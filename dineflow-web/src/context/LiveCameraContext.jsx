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

  // Track empty duration per table for the Turnover average calculation
  const [emptyStats, setEmptyStats] = useState(() => {
    const now = Date.now();
    const initial = {};
    loadFloorTables().forEach((t) => {
      const secs = typeof t.emptySecs === 'number' ? t.emptySecs : 480;
      initial[t.label] = {
        recordedSecs: secs,
        emptySince: t.state === 'available' ? now - secs * 1000 : null,
      };
    });
    return initial;
  });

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

  const updateEmptyStat = useCallback((label, isNowEmpty, ts = Date.now()) => {
    setEmptyStats((prev) => {
      const cur = prev[label] || { recordedSecs: 480, emptySince: null };
      if (isNowEmpty) {
        if (cur.emptySince !== null) return prev;
        return { ...prev, [label]: { ...cur, emptySince: ts } };
      }
      if (cur.emptySince === null) return prev;
      const elapsed = Math.max(1, Math.round((ts - cur.emptySince) / 1000));
      return { ...prev, [label]: { recordedSecs: elapsed, emptySince: null } };
    });
  }, []);

  const setTableOverride = useCallback(
    (label, stateKey) => {
      setOverrides((prev) => ({ ...prev, [label]: stateKey }));
      updateEmptyStat(label, stateKey === 'available');
    },
    [updateEmptyStat]
  );

  const clearTableOverride = useCallback((label) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[label];
      return next;
    });
  }, []);

  // Waitlist management helpers shared by Manager & Staff views
  const assignWaitlistTable = useCallback(
    (partyId, tableLabel) => {
      const cleanTable = (tableLabel || '').trim();
      persistWaitlist((prev) =>
        prev.map((p) => {
          if (p.id === partyId) {
            return { ...p, table: cleanTable };
          }
          // Ensure only one active waiting party holds a specific table at a time
          if (cleanTable && p.status !== 'seated' && p.table === cleanTable) {
            return { ...p, table: '' };
          }
          return p;
        })
      );
    },
    [persistWaitlist]
  );

  const updateWaitlistParty = useCallback(
    (partyId, patch) => {
      persistWaitlist((prev) =>
        prev.map((p) => (p.id === partyId ? { ...p, ...patch } : p))
      );
    },
    [persistWaitlist]
  );

  const addWaitlistParty = useCallback(
    ({ name, size, table = '' }) => {
      const cleanName = (name || '').trim() || 'Walk-in';
      const cleanTable = (table || '').trim();
      const newParty = {
        id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        size: Math.max(1, Number(size) || 2),
        waited: 0,
        status: 'waiting',
        table: cleanTable,
      };
      persistWaitlist((prev) => {
        const cleaned = cleanTable
          ? prev.map((p) =>
              p.status !== 'seated' && p.table === cleanTable ? { ...p, table: '' } : p
            )
          : prev;
        return [...cleaned, newParty];
      });
      return newParty;
    },
    [persistWaitlist]
  );

  const removeWaitlistParty = useCallback(
    (partyId) => {
      persistWaitlist((prev) => prev.filter((p) => p.id !== partyId));
    },
    [persistWaitlist]
  );

  const seatWaitlistParty = useCallback(
    (partyId, tableLabel) => {
      const party = waitlistParties.find((p) => p.id === partyId);
      const targetTable = (tableLabel || party?.table || '').trim();
      if (!party || !targetTable) return;
      persistWaitlist((prev) =>
        prev.map((p) =>
          p.id === partyId ? { ...p, status: 'seated', table: targetTable } : p
        )
      );
      setTableHolder(targetTable, party.name);
      setTableOverride(targetTable, 'seated');
    },
    [waitlistParties, persistWaitlist, setTableHolder, setTableOverride]
  );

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

    setEmptyStats((prev) => {
      const next = { ...prev };
      Object.entries(countsByTable).forEach(([label, count]) => {
        const cur = prev[label] || { recordedSecs: 480, emptySince: null };
        if (count > 0 && cur.emptySince !== null) {
          const elapsed = Math.max(1, Math.round((scanTime - cur.emptySince) / 1000));
          next[label] = { recordedSecs: elapsed, emptySince: null };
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

  // Continuous background scan every 1 second
  useEffect(() => {
    if (!autoScan || !activeCam || activeCam.type === 'mock') return;
    const id = setInterval(() => {
      runAiScan();
    }, 1000);
    return () => clearInterval(id);
  }, [autoScan, activeCam, runAiScan]);

  // Ticker for 10s leave buffer countdown & live Turnover empty-time average
  const hasActiveBuffer = Object.values(aiBuffers).some(
    (b) => b.leftAt && nowTs - b.leftAt < LEAVE_BUFFER_MS
  );

  useEffect(() => {
    const id = setInterval(
      () => {
        setNowTs(Date.now());
      },
      hasActiveBuffer ? 500 : 1000
    );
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
        assignWaitlistTable,
        updateWaitlistParty,
        addWaitlistParty,
        removeWaitlistParty,
        seatWaitlistParty,
        overrides,
        setTableOverride,
        clearTableOverride,
        emptyStats,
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