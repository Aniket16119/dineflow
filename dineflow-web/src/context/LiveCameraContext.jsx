import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadAiResults,
  loadCameras,
  loadFloorTables,
  loadWaitlist,
  saveAiResults,
  saveCameras,
  saveFloorTables,
  saveWaitlist,
} from '../utils/cameraStore';
import { scanCameraZones } from '../utils/aiScanner';
import { LiveCameraContext } from './useLiveCamera';

const LEAVE_BUFFER_MS = 10000;

export function LiveCameraProvider({ children }) {
  const [cameras, setCameras] = useState(() => loadCameras());
  const [floorTables, setFloorTablesState] = useState(() => loadFloorTables());
  const [waitlistParties, setWaitlistPartiesState] = useState(() => loadWaitlist());
  const [overrides, setOverrides] = useState({});

  const [activeCamId, setActiveCamId] = useState(() => {
    const saved = localStorage.getItem('dineflow_active_cam_v1');
    const list = loadCameras();
    return list.some((c) => c.id === saved) ? saved : list[0]?.id || 'c1';
  });
  const [autoScan, setAutoScan] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPeople, setAiPeople] = useState([]);
  const [aiResults, setAiResults] = useState(() => loadAiResults());
  const [aiBuffers, setAiBuffers] = useState({});
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [aiStatus, setAiStatus] = useState('');
  const [streamState, setStreamState] = useState({ key: '', stream: null });

  const hiddenVideoRef = useRef(null);
  const busyRef = useRef(false);

  const activeCam = cameras.find((c) => c.id === activeCamId) || cameras[0];
  const activeCamIdVal = activeCam?.id || '';
  const activeCamType = activeCam?.type || '';
  const activeDeviceId = activeCam?.deviceId || '';
  const activeCamKey = `${activeCamIdVal}:${activeCamType}:${activeDeviceId}`;

  const liveStream =
    activeCamType === 'device' && streamState.key === activeCamKey
      ? streamState.stream
      : null;

  const persistCameras = useCallback((nextOrUpdater) => {
    setCameras((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      saveCameras(next);
      return next;
    });
  }, []);

  const persistFloorTables = useCallback((nextOrUpdater) => {
    setFloorTablesState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      saveFloorTables(next);
      return next;
    });
  }, []);

  const setTableHolder = useCallback(
    (label, holderName) => {
      const clean = (holderName || '').trim();
      persistFloorTables((prev) =>
        prev.map((t) => (t.label === label ? { ...t, holder: clean } : t))
      );
    },
    [persistFloorTables]
  );

  const persistWaitlist = useCallback((nextOrUpdater) => {
    setWaitlistPartiesState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      saveWaitlist(next);
      return next;
    });
  }, []);

  const setTableOverride = useCallback((label, stateKey) => {
    setOverrides((prev) => ({ ...prev, [label]: stateKey }));
  }, []);

  const clearTableOverride = useCallback((label) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[label];
      return next;
    });
  }, []);

  const selectCamera = useCallback((id) => {
    setActiveCamId(id);
    localStorage.setItem('dineflow_active_cam_v1', id);
    setAiPeople([]);
    setAiStatus('');
  }, []);

  // Apply AI detections and track the 10-second "Guests left" buffer per table
  const applyAiCounts = useCallback((countsByTable) => {
    const scanTime = Date.now();
    const merged = saveAiResults(countsByTable);
    setAiResults(merged);
    setAiBuffers((prev) => {
      const next = { ...prev };
      Object.entries(countsByTable).forEach(([label, count]) => {
        const entry = prev[label] || { wasOccupied: false, leftAt: null };
        if (count > 0) {
          next[label] = { wasOccupied: true, leftAt: null };
        } else if (entry.wasOccupied) {
          next[label] = { wasOccupied: false, leftAt: scanTime };
        } else if (entry.leftAt && scanTime - entry.leftAt >= LEAVE_BUFFER_MS) {
          next[label] = { wasOccupied: false, leftAt: null };
        } else {
          next[label] = entry;
        }
      });
      return next;
    });
    setNowTs(scanTime);
  }, []);

  // Keep the selected PC/USB webcam running continuously across all pages
  useEffect(() => {
    let stream = null;
    let cancelled = false;

    if (activeCamType !== 'device') {
      if (hiddenVideoRef.current) hiddenVideoRef.current.srcObject = null;
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) return;

    const constraints = {
      video: activeDeviceId ? { deviceId: { exact: activeDeviceId } } : true,
      audio: false,
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        setStreamState({ key: activeCamKey, stream: mediaStream });
        if (hiddenVideoRef.current) {
          hiddenVideoRef.current.srcObject = mediaStream;
        }
      })
      .catch((err) => {
        if (!cancelled) setAiStatus(err?.message || 'Unable to access camera.');
      });

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [activeCamKey, activeCamType, activeDeviceId]);

  const runAiScan = useCallback(async () => {
    if (!activeCam || activeCam.type === 'mock' || busyRef.current) return;
    const videoEl = hiddenVideoRef.current;
    if (!videoEl || !videoEl.videoWidth) return;

    busyRef.current = true;
    setAiBusy(true);
    try {
      const res = await scanCameraZones(videoEl, activeCam.zones);
      setAiPeople(res.people);
      applyAiCounts(res.countsByTable);
      const total = res.people.length;
      setAiStatus(`AI scanned: ${total} ${total === 1 ? 'person' : 'people'} detected`);
    } catch (err) {
      setAiStatus(err?.message || 'AI scan failed.');
    } finally {
      busyRef.current = false;
      setAiBusy(false);
    }
  }, [activeCam, applyAiCounts]);

  // Continuous background scan every 2 seconds
  useEffect(() => {
    if (!autoScan || !activeCam || activeCam.type === 'mock') return;
    const id = setInterval(() => {
      runAiScan();
    }, 1000);
    return () => clearInterval(id);
  }, [autoScan, activeCam, runAiScan]);

  // Smooth countdown ticker while any table is inside the 10-second leave buffer
  const hasActiveBuffer = Object.values(aiBuffers).some(
    (b) => b.leftAt && nowTs - b.leftAt < LEAVE_BUFFER_MS
  );

  useEffect(() => {
    if (!hasActiveBuffer) return;
    const id = setInterval(() => {
      setNowTs(Date.now());
    }, 500);
    return () => clearInterval(id);
  }, [hasActiveBuffer]);

  return (
    <LiveCameraContext.Provider
      value={{
        cameras,
        persistCameras,
        floorTables,
        persistFloorTables,
        setTableHolder,
        waitlistParties,
        persistWaitlist,
        overrides,
        setTableOverride,
        clearTableOverride,
        activeCamId,
        activeCam,
        selectCamera,
        autoScan,
        setAutoScan,
        aiBusy,
        aiPeople,
        aiResults,
        aiBuffers,
        nowTs,
        leaveBufferMs: LEAVE_BUFFER_MS,
        aiStatus,
        liveStream,
        runAiScan,
        applyAiCounts,
      }}
    >
      <video
        ref={hiddenVideoRef}
        autoPlay
        playsInline
        muted
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
      />
      {children}
    </LiveCameraContext.Provider>
  );
}