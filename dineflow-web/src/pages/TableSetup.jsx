import { useCallback, useEffect, useRef, useState } from 'react';
import Header from '../components/Header';
import CameraFeed from '../components/CameraFeed';
import { listVideoDevices } from '../utils/cameraStore';
import { useLiveCamera } from '../context/useLiveCamera';

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

// Persists last selected zone per camera even when switching between Floor map and Table setup
const lastSelectedByCam = {};

export default function TableSetup() {
  const {
    cameras,
    persistCameras,
    activeCam: currentCam,
    selectCamera: setCamId,
    autoScan,
    setAutoScan,
    aiBusy,
    aiPeople,
    aiResults: aiCounts,
    aiStatus,
    liveStream,
    runAiScan,
  } = useLiveCamera();

  const [selectedId, setSelectedId] = useState(() => {
    const remembered = currentCam?.id ? lastSelectedByCam[currentCam.id] : '';
    const found = currentCam?.zones.find((z) => z.id === remembered);
    return found?.id || currentCam?.zones[0]?.id || '';
  });
  const sel = currentCam?.zones.find((z) => z.id === selectedId) || currentCam?.zones[0] || null;

  const [editLabel, setEditLabel] = useState(sel?.label || '');
  const [editSeats, setEditSeats] = useState(sel?.seats || 4);
  const [savedMsg, setSavedMsg] = useState('');

  // Drag / resize state on camera frame
  const stageRef = useRef(null);
  const dragRef = useRef(null);

  // Add Camera Modal state
  const [addCamOpen, setAddCamOpen] = useState(false);
  const [camSourceType, setCamSourceType] = useState('device');
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [newCamName, setNewCamName] = useState('');
  const [newStreamUrl, setNewStreamUrl] = useState('');
  const [deviceError, setDeviceError] = useState('');
  const [scanning, setScanning] = useState(false);

  const currentCamId = currentCam?.id;

  const updateZoneRect = useCallback(
    (zoneId, patch) => {
      persistCameras((prev) =>
        prev.map((c) =>
          c.id === currentCamId
            ? {
                ...c,
                zones: c.zones.map((z) => (z.id === zoneId ? { ...z, ...patch } : z)),
              }
            : c
        )
      );
    },
    [currentCamId, persistCameras]
  );

  // Pointer drag/resize handlers
  useEffect(() => {
    const onMove = (e) => {
      const d = dragRef.current;
      const stage = stageRef.current;
      if (!d || !stage) return;
      const rect = stage.getBoundingClientRect();
      const dxPct = ((e.clientX - d.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - d.startY) / rect.height) * 100;

      if (d.mode === 'move') {
        const nx = clamp(Math.round(d.origX + dxPct), 0, 100 - d.origW);
        const ny = clamp(Math.round(d.origY + dyPct), 0, 100 - d.origH);
        updateZoneRect(d.zoneId, { x: nx, y: ny });
      } else if (d.mode === 'resize') {
        const nw = clamp(Math.round(d.origW + dxPct), 8, 100 - d.origX);
        const nh = clamp(Math.round(d.origH + dyPct), 8, 100 - d.origY);
        updateZoneRect(d.zoneId, { w: nw, h: nh });
      }
    };
    const onUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setSavedMsg('Outline updated');
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [updateZoneRect]);

  const scanDevices = async (requestPermission = true) => {
    setScanning(true);
    setDeviceError('');
    try {
      const list = await listVideoDevices(requestPermission);
      setDevices(list);
      if (list.length > 0) {
        const first = list[0];
        setSelectedDeviceId(first.deviceId);
        setNewCamName((prev) => prev || first.label || 'PC Camera 1');
      } else {
        setDeviceError('No webcam or USB camera found on this PC.');
      }
    } catch (err) {
      setDeviceError(err?.message || 'Permission denied or no camera available.');
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (addCamOpen && camSourceType === 'device') {
      listVideoDevices(false)
        .then((list) => {
          setDevices(list);
          if (list.length > 0 && !selectedDeviceId) {
            setSelectedDeviceId(list[0].deviceId);
            if (list[0].label) setNewCamName((prev) => prev || list[0].label);
          }
        })
        .catch(() => {});
    }
  }, [addCamOpen, camSourceType, selectedDeviceId]);

  const selectZone = (z) => {
    setSelectedId(z.id);
    setEditLabel(z.label);
    setEditSeats(z.seats);
    if (currentCam?.id) {
      lastSelectedByCam[currentCam.id] = z.id;
    }
    setSavedMsg('');
  };

  const handleCamChange = (nextCamId) => {
    if (currentCam?.id && sel?.id) {
      lastSelectedByCam[currentCam.id] = sel.id;
    }
    setCamId(nextCamId);

    const nextCam = cameras.find((c) => c.id === nextCamId);
    const rememberedId = lastSelectedByCam[nextCamId];
    const targetZone =
      nextCam?.zones.find((z) => z.id === rememberedId) ||
      nextCam?.zones.find((z) => z.label === sel?.label) ||
      nextCam?.zones[0];

    if (targetZone) {
      setSelectedId(targetZone.id);
      setEditLabel(targetZone.label);
      setEditSeats(targetZone.seats);
      lastSelectedByCam[nextCamId] = targetZone.id;
    } else {
      setSelectedId('');
      setEditLabel('');
      setEditSeats(4);
    }
    setSavedMsg('');
  };

  const handleSave = () => {
    if (!sel) return;
    const cleanLabel = (editLabel || '').trim() || sel.label;
    const cleanSeats = Math.max(1, Number(editSeats) || sel.seats);
    const next = cameras.map((c) =>
      c.id === currentCam.id
        ? {
            ...c,
            zones: c.zones.map((z) =>
              z.id === sel.id ? { ...z, label: cleanLabel, seats: cleanSeats } : z
            ),
          }
        : c
    );
    persistCameras(next);
    setSavedMsg(`Saved ${cleanLabel} (${cleanSeats} seats)`);
  };

  const handleAddTable = () => {
    const existingLabels = new Set(cameras.flatMap((c) => c.zones.map((z) => z.label)));
    let num = 1;
    while (existingLabels.has(`T${num}`)) num += 1;
    const nextLabel = `T${num}`;
    const newZone = { id: `zone-${Date.now()}`, label: nextLabel, x: 38, y: 36, w: 22, h: 26, seats: 4 };
    const next = cameras.map((c) =>
      c.id === currentCam.id ? { ...c, zones: [...c.zones, newZone] } : c
    );
    persistCameras(next);
    setSelectedId(newZone.id);
    setEditLabel(newZone.label);
    setEditSeats(newZone.seats);
    if (currentCam?.id) lastSelectedByCam[currentCam.id] = newZone.id;
    setSavedMsg(`Added ${nextLabel} to ${currentCam.name}`);
  };

  const handleDeleteZone = () => {
    if (!sel) return;
    const remaining = currentCam.zones.filter((z) => z.id !== sel.id);
    const next = cameras.map((c) =>
      c.id === currentCam.id ? { ...c, zones: remaining } : c
    );
    persistCameras(next);
    const first = remaining[0];
    setSelectedId(first ? first.id : '');
    setEditLabel(first ? first.label : '');
    setEditSeats(first ? first.seats : 4);
    if (currentCam?.id) lastSelectedByCam[currentCam.id] = first ? first.id : '';
    setSavedMsg(`Removed ${sel.label}`);
  };

  const handleAddCamera = (e) => {
    e.preventDefault();
    const id = 'cam-' + Date.now();
    const code = 'CAM-' + String(cameras.length + 1).padStart(2, '0');
    const chosenDev = devices.find((d) => d.deviceId === selectedDeviceId);
    const fallbackName =
      camSourceType === 'device'
        ? chosenDev?.label || `USB / PC Camera ${cameras.length + 1}`
        : `IP Camera ${cameras.length + 1}`;

    const initialZone = {
      id: `zone-${Date.now()}`,
      label: sel?.label || 'T1',
      x: 25,
      y: 30,
      w: 24,
      h: 30,
      seats: sel?.seats || 4,
    };

    const newCam = {
      id,
      name: (newCamName || '').trim() || fallbackName,
      code,
      type: camSourceType,
      deviceId: camSourceType === 'device' ? selectedDeviceId : '',
      streamUrl: camSourceType === 'stream' ? (newStreamUrl || '').trim() : '',
      zones: [initialZone],
    };

    const next = [...cameras, newCam];
    persistCameras(next);
    setCamId(newCam.id);
    setSelectedId(initialZone.id);
    setEditLabel(initialZone.label);
    setEditSeats(initialZone.seats);
    lastSelectedByCam[newCam.id] = initialZone.id;
    setAddCamOpen(false);
    setNewCamName('');
    setNewStreamUrl('');
    setSavedMsg(`Added ${newCam.name}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', fontFamily: 'Inter,system-ui,sans-serif' }}>
      <Header/>
      <main style={{ flexGrow: 1, width: '100%', maxWidth: 1320, margin: '0 auto', padding: 32, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Table setup</h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#7A6455' }}>
              Drag boxes to move tables, drag the bottom-right corner to resize outlines, and run AI Scan on your webcam.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              onClick={runAiScan}
              disabled={aiBusy}
              style={{
                minHeight: 42,
                padding: '0 16px',
                borderRadius: 999,
                border: '1px solid #667A45',
                background: '#667A45',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {aiBusy ? 'Scanning...' : 'AI Scan Tables'}
            </button>
            <button
              onClick={() => setAutoScan((a) => !a)}
              aria-pressed={autoScan}
              style={{
                minHeight: 42,
                padding: '0 16px',
                borderRadius: 999,
                border: `1px solid ${autoScan ? '#B85A1C' : '#DCCDB5'}`,
                background: autoScan ? '#B85A1C' : '#FFFDF9',
                color: autoScan ? '#FFFFFF' : '#3B2A22',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {autoScan ? 'Auto-Scan: ON' : 'Auto-Scan: OFF'}
            </button>
            <button
              onClick={() => {
                setDeviceError('');
                setAddCamOpen(true);
              }}
              style={{
                minHeight: 42,
                padding: '0 18px',
                borderRadius: 999,
                border: 'none',
                background: '#3B2A22',
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <svg aria-hidden width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add camera
            </button>
          </div>
        </header>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
          {/* Camera view */}
          <section aria-label="Camera view" style={{ flex: '3 1 520px', minWidth: 0, background: '#FFFDF9', borderRadius: 16, border: '1px solid #EADFCB', boxShadow: '0 1px 2px rgba(59,42,34,0.04), 0 10px 30px rgba(59,42,34,0.06)', padding: 20, boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600 }}>
                Camera
                <select
                  value={currentCam?.id || ''}
                  onChange={(e) => handleCamChange(e.target.value)}
                  style={{ minHeight: 38, padding: '0 10px', border: '1px solid #DCCDB5', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', background: '#FFFFFF' }}
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.type === 'device' ? '(PC/USB)' : c.type === 'stream' ? '(Stream)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <span style={{ fontSize: 12, color: aiStatus ? '#667A45' : '#7A6455', fontWeight: aiStatus ? 600 : 400 }}>
                {aiStatus || 'Drag box to move · drag corner dot to resize'}
              </span>
            </div>

            <div
              ref={stageRef}
              style={{ position: 'relative', width: '100%', aspectRatio: '16/9', background: '#3A2C25', borderRadius: 10, overflow: 'hidden', touchAction: 'none', userSelect: 'none' }}
            >
              <CameraFeed camera={currentCam} sharedStream={liveStream} />
              <div style={{ position: 'absolute', left: 12, top: 10, zIndex: 2, padding: '2px 8px', borderRadius: 6, background: 'rgba(42,32,27,0.72)', fontSize: 12, color: '#EBDDC8' }}>
                {currentCam?.code} · {currentCam?.type === 'device' ? 'LIVE PC/USB FEED' : currentCam?.type === 'stream' ? 'LIVE STREAM' : 'live view (placeholder)'}
              </div>

              {/* AI detected person boxes */}
              {aiPeople.map((p) => (
                <div
                  key={p.id}
                  style={{
                    position: 'absolute',
                    zIndex: 2,
                    left: p.x + '%',
                    top: p.y + '%',
                    width: p.w + '%',
                    height: p.h + '%',
                    border: '2px solid #E6CFA1',
                    background: 'rgba(230,207,161,0.12)',
                    borderRadius: 4,
                    pointerEvents: 'none',
                  }}
                >
                  <span style={{ position: 'absolute', left: -2, top: -18, padding: '1px 5px', borderRadius: 3, background: '#E6CFA1', color: '#2A201B', fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {p.tag}
                  </span>
                </div>
              ))}

              {/* Editable Table Zone Outlines */}
              {currentCam?.zones.map((z) => {
                const on = sel && z.id === sel.id;
                const aiCount = aiCounts[z.label];
                return (
                  <div
                    key={z.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      selectZone(z);
                      dragRef.current = {
                        mode: 'move',
                        zoneId: z.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: z.x,
                        origY: z.y,
                        origW: z.w,
                        origH: z.h,
                      };
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Zone for table ${z.label}`}
                    style={{
                      position: 'absolute',
                      zIndex: on ? 4 : 3,
                      left: z.x + '%',
                      top: z.y + '%',
                      width: z.w + '%',
                      height: z.h + '%',
                      border: `2px dashed ${on ? '#FFFFFF' : '#D9C6A6'}`,
                      background: on ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)',
                      borderRadius: 6,
                      color: '#FFFFFF',
                      fontSize: 13,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      padding: 6,
                      cursor: 'move',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span>{z.label}</span>
                    {typeof aiCount === 'number' && (
                      <span style={{ padding: '1px 6px', borderRadius: 999, background: aiCount > 0 ? '#667A45' : 'rgba(0,0,0,0.5)', fontSize: 11 }}>
                        {aiCount}p
                      </span>
                    )}
                    {/* Bottom-right resize handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        selectZone(z);
                        dragRef.current = {
                          mode: 'resize',
                          zoneId: z.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: z.x,
                          origY: z.y,
                          origW: z.w,
                          origH: z.h,
                        };
                      }}
                      title="Drag to resize outline"
                      style={{
                        position: 'absolute',
                        right: -6,
                        bottom: -6,
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        background: '#E6CFA1',
                        border: '2px solid #3B2A22',
                        cursor: 'nwse-resize',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Selected table panel */}
          <section aria-label="Selected table" style={{ flex: '1 1 280px', minWidth: 0, background: '#FFFDF9', borderRadius: 16, border: '1px solid #EADFCB', boxShadow: '0 1px 2px rgba(59,42,34,0.04), 0 10px 30px rgba(59,42,34,0.06)', padding: 20, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{sel ? `Table ${sel.label}` : 'No zone selected'}</h2>
            {sel && (
              <>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
                  Table label
                  <input
                    type="text"
                    value={editLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditLabel(val);
                      if (val.trim()) updateZoneRect(sel.id, { label: val.trim() });
                    }}
                    style={{ minHeight: 40, padding: '0 12px', border: '1px solid #DCCDB5', borderRadius: 8, fontSize: 14, fontFamily: 'inherit' }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
                  Seats
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={editSeats}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditSeats(val);
                      updateZoneRect(sel.id, { seats: Math.max(1, Number(val) || sel.seats) });
                    }}
                    style={{ minHeight: 40, padding: '0 12px', border: '1px solid #DCCDB5', borderRadius: 8, fontSize: 14, fontFamily: 'inherit' }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: '#7A6455' }}>
                    Left X ({sel.x}%)
                    <input type="range" min={0} max={90} value={sel.x} onChange={(e) => updateZoneRect(sel.id, { x: clamp(Number(e.target.value), 0, 100 - sel.w) })} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: '#7A6455' }}>
                    Top Y ({sel.y}%)
                    <input type="range" min={0} max={90} value={sel.y} onChange={(e) => updateZoneRect(sel.id, { y: clamp(Number(e.target.value), 0, 100 - sel.h) })} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: '#7A6455' }}>
                    Width ({sel.w}%)
                    <input type="range" min={8} max={90} value={sel.w} onChange={(e) => updateZoneRect(sel.id, { w: clamp(Number(e.target.value), 8, 100 - sel.x) })} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: '#7A6455' }}>
                    Height ({sel.h}%)
                    <input type="range" min={8} max={90} value={sel.h} onChange={(e) => updateZoneRect(sel.id, { h: clamp(Number(e.target.value), 8, 100 - sel.y) })} />
                  </label>
                </div>
              </>
            )}
            {savedMsg && <div role="status" style={{ fontSize: 12, fontWeight: 600, color: '#667A45', background: '#EEF1E4', padding: '8px 12px', borderRadius: 8 }}>{savedMsg}</div>}
            {sel && (
              <button onClick={handleSave} style={{ minHeight: 44, border: 'none', borderRadius: 10, background: '#3B2A22', color: '#FFFFFF', fontSize: 14, fontWeight: 700 }}>
                Save zone
              </button>
            )}
            <button onClick={handleAddTable} style={{ minHeight: 42, border: '1px solid #3B2A22', borderRadius: 10, background: '#FFFFFF', color: '#3B2A22', fontSize: 14, fontWeight: 600 }}>
              Add new table
            </button>
            {sel && (
              <button onClick={handleDeleteZone} style={{ minHeight: 38, border: '1px solid #E8C1A3', borderRadius: 10, background: '#F7E4D6', color: '#B85A1C', fontSize: 13, fontWeight: 600 }}>
                Remove zone
              </button>
            )}
          </section>
        </div>
      </main>

      {/* Add Camera Modal */}
      {addCamOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(32,22,17,0.55)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <form onSubmit={handleAddCamera} role="dialog" aria-modal aria-label="Add camera" style={{ width: '100%', maxWidth: 460, background: '#FFFDF9', borderRadius: 20, border: '1px solid #EADFCB', boxShadow: '0 24px 60px rgba(32,22,17,0.35)', padding: 26, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontFamily: 'Fraunces,Georgia,serif', fontSize: 22, fontWeight: 600 }}>Add camera</h2>
              <button type="button" onClick={() => setAddCamOpen(false)} aria-label="Close" style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #EADFCB', background: '#FFFDF9', color: '#3B2A22', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg aria-hidden width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>

            <div role="group" aria-label="Camera source type" style={{ display: 'flex', gap: 8 }}>
              {[
                ['device', 'PC / USB Camera'],
                ['stream', 'HTTP / Stream URL'],
              ].map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setCamSourceType(type)}
                  style={{
                    flex: 1,
                    minHeight: 40,
                    borderRadius: 10,
                    border: `1px solid ${camSourceType === type ? '#3B2A22' : '#DCCDB5'}`,
                    background: camSourceType === type ? '#3B2A22' : '#FFFFFF',
                    color: camSourceType === type ? '#FFFFFF' : '#3B2A22',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {camSourceType === 'device' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Select PC / USB device</span>
                  <button
                    type="button"
                    onClick={() => scanDevices(true)}
                    disabled={scanning}
                    style={{ minHeight: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #DCCDB5', background: '#F8F2E8', color: '#3B2A22', fontSize: 12, fontWeight: 600 }}
                  >
                    {scanning ? 'Scanning...' : 'Scan PC cameras'}
                  </button>
                </div>
                <select
                  value={selectedDeviceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedDeviceId(id);
                    const found = devices.find((d) => d.deviceId === id);
                    if (found?.label) setNewCamName(found.label);
                  }}
                  style={{ minHeight: 44, padding: '0 10px', border: '1px solid #DCCDB5', borderRadius: 10, fontSize: 14, fontFamily: 'inherit', background: '#FFFFFF' }}
                >
                  {devices.length === 0 ? (
                    <option value="">Click "Scan PC cameras" to detect devices</option>
                  ) : (
                    devices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Camera ${idx + 1} (allow permission to see name)`}
                      </option>
                    ))
                  )}
                </select>
                {deviceError && <div style={{ fontSize: 12, color: '#B85A1C' }}>{deviceError}</div>}
              </div>
            ) : (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                Stream URL (MJPEG / MP4 / WebM)
                <input
                  type="url"
                  required
                  value={newStreamUrl}
                  onChange={(e) => setNewStreamUrl(e.target.value)}
                  placeholder="http://localhost:8000/cameras/1/stream"
                  style={{ minHeight: 44, padding: '0 12px', border: '1px solid #DCCDB5', borderRadius: 10, fontSize: 14, fontFamily: 'inherit' }}
                />
              </label>
            )}

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
              Camera name
              <input
                type="text"
                value={newCamName}
                onChange={(e) => setNewCamName(e.target.value)}
                placeholder="e.g. Classroom Cam 1"
                style={{ minHeight: 44, padding: '0 12px', border: '1px solid #DCCDB5', borderRadius: 10, fontSize: 14, fontFamily: 'inherit' }}
              />
            </label>

            <button type="submit" style={{ minHeight: 46, border: 'none', borderRadius: 12, background: '#3B2A22', color: '#FFFFFF', fontSize: 15, fontWeight: 700 }}>
              Use this camera
            </button>
          </form>
        </div>
      )}
    </div>
  );
}