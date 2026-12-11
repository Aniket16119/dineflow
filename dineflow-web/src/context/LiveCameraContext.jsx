import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadAiResults,
  loadCameras,
  saveAiResults,
  saveCameras,
} from '../utils/cameraStore';
import { scanCameraZones } from '../utils/aiScanner';
import { LiveCameraContext } from './useLiveCamera';

export function LiveCameraProvider({ children }) {
  const [cameras, setCameras] = useState(() => loadCameras());
  const [activeCamId, setActiveCamId] = useState(() => {
    const saved = localStorage.getItem('dineflow_active_cam_v1');
    const list = loadCameras();
    return list.some((c) => c.id === saved) ? saved : list[0]?.id || 'c1';
  });
  const [autoScan, setAutoScan] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPeople, setAiPeople] = useState([]);
  const [aiResults, setAiResults] = useState(() => loadAiResults());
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

  const selectCamera = useCallback((id) => {
    setActiveCamId(id);
    localStorage.setItem('dineflow_active_cam_v1', id);
    setAiPeople([]);
    setAiStatus('');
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
      const merged = saveAiResults(res.countsByTable);
      setAiResults(merged);
      const total = res.people.length;
      setAiStatus(`AI scanned: ${total} ${total === 1 ? 'person' : 'people'} detected`);
    } catch (err) {
      setAiStatus(err?.message || 'AI scan failed.');
    } finally {
      busyRef.current = false;
      setAiBusy(false);
    }
  }, [activeCam]);

  // Continuous background scan every 2 seconds
  useEffect(() => {
    if (!autoScan || !activeCam || activeCam.type === 'mock') return;
    const id = setInterval(() => {
      runAiScan();
    }, 2000);
    return () => clearInterval(id);
  }, [autoScan, activeCam, runAiScan]);

  return (
    <LiveCameraContext.Provider
      value={{
        cameras,
        persistCameras,
        activeCamId,
        activeCam,
        selectCamera,
        autoScan,
        setAutoScan,
        aiBusy,
        aiPeople,
        aiResults,
        aiStatus,
        liveStream,
        runAiScan,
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