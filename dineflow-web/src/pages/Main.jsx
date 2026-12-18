import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import CameraFeed from '../components/CameraFeed';
import { scanCameraZones } from '../utils/aiScanner';
import { useLiveCamera } from '../context/useLiveCamera';

const STATES = {
  available: { fill: '#667A45', text: '#FFFFFF', label: 'Available', name: 'Available', short: 'Free' },
  booked:    { fill: '#2E6B7E', text: '#FFFFFF', label: 'Booked for waitlist guest', name: 'Booked', short: 'Booked' },
  seated:    { fill: '#CFAE6B', text: '#3B2A22', label: 'Seated, waiting to be greeted', name: 'Seated', short: 'Seated' },
  eating:    { fill: '#6F5444', text: '#FFFFFF', label: 'Eating', name: 'Eating', short: 'Eating' },
  left:      { fill: '#B3A89C', text: '#3B2A22', label: 'Guests left', name: 'Guests left', short: 'Left' },
  clean:     { fill: '#B85A1C', text: '#FFFFFF', label: 'Needs cleaning', name: 'Needs cleaning', short: 'Clean' },
};

const tableSize = (n) => n <= 2 ? ['58px','58px','50%'] : n <= 4 ? ['74px','74px','18px'] : ['112px','66px','20px'];

const PEOPLE = {
  c1:[['Guest 14',49,46,5,18,'g'],['Guest 15',55,48,5,17,'g'],['Guest 16',60,52,5,17,'g'],['Guest 21',11,10,5,17,'g'],['Guest 22',17,12,5,16,'g'],['Staff 4',34,6,5,20,'s'],['Guest 30',33,9,5,16,'g']],
  c2:[['Guest 3',32,24,5,17,'g'],['Guest 4',37,26,5,17,'g'],['Guest 7',55,20,5,18,'g'],['Guest 8',61,22,5,18,'g'],['Guest 9',78,20,5,18,'g'],['Staff 1',70,60,5,22,'s']],
  c3:[['Guest 40',60,32,5,18,'g'],['Guest 41',66,34,5,18,'g'],['Guest 42',72,33,5,18,'g'],['Guest 43',78,35,5,18,'g']],
};

const LEGEND = [
  ['#667A45','Available'],
  ['#2E6B7E','Booked'],
  ['#CFAE6B','Seated'],
  ['#6F5444','Eating'],
  ['#B3A89C','Guests left'],
  ['#B85A1C','Needs cleaning'],
];

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

function formatEmptyDuration(totalSecs) {
  const secs = Math.max(0, Math.round(totalSecs));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem === 0 ? `${mins} min` : `${mins}m ${rem}s`;
}

export default function Main() {
  const {
    cameras,
    floorTables,
    persistFloorTables,
    setTableHolder,
    waitlistParties,
    assignWaitlistTable,
    seatWaitlistParty,
    overrides,
    setTableOverride,
    clearTableOverride,
    emptyStats,
    aiResults,
    aiBuffers,
    nowTs,
    leaveBufferMs,
    aiPeople: liveAiPeople,
    aiBusy: liveAiBusy,
    aiStatus: liveAiStatus,
    liveStream,
    activeCamId,
    runAiScan: runGlobalAiScan,
    applyAiCounts,
  } = useLiveCamera();

  const [selected, setSelected] = useState('T5');
  const [holderInput, setHolderInput] = useState(() => {
    const t = floorTables.find((x) => x.label === 'T5');
    return t?.holder || '';
  });
  const [holderSavedMsg, setHolderSavedMsg] = useState('');
  const [editLayout, setEditLayout] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
  const [cam, setCam] = useState(() => activeCamId || cameras[0]?.id || 'c1');

  // 1-second hover preview state
  const [hoverPreview, setHoverPreview] = useState(null);
  const hoverTimerRef = useRef(null);

  // Local AI scan state for non-active cameras inside Live Cameras modal
  const mediaElRef = useRef(null);
  const [aiPeople, setAiPeople] = useState([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState('');

  // Floor drag state
  const floorRef = useRef(null);
  const dragTableRef = useRef(null);

  useEffect(() => {
    const onMove = (e) => {
      const d = dragTableRef.current;
      const el = floorRef.current;
      if (!d || !el) return;
      const rect = el.getBoundingClientRect();
      const nx = clamp(Math.round(((e.clientX - rect.left) / rect.width) * 100), 6, 94);
      const ny = clamp(Math.round(((e.clientY - rect.top) / rect.height) * 100), 8, 92);
      persistFloorTables((prev) =>
        prev.map((t) => (t.label === d.label ? { ...t, x: nx, y: ny } : t))
      );
    };
    const onUp = () => {
      dragTableRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [persistFloorTables]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const findRecordingCamera = (label) =>
    cameras.find((c) => c.type !== 'mock' && c.zones?.some((z) => z.label === label)) || null;

  const findCamForTable = (label) => {
    const liveMatch = findRecordingCamera(label);
    if (liveMatch) return liveMatch.id;
    const anyMatch = cameras.find((c) => c.zones?.some((z) => z.label === label));
    return anyMatch?.id || activeCamId || cameras[0]?.id || 'c1';
  };

  const waitingList = waitlistParties.filter((p) => p.status !== 'seated');

  const tables = floorTables.map((r) => {
    const manual = overrides[r.label];
    const aiCount = aiResults[r.label];
    const buffer = aiBuffers[r.label];
    const remainingMs = buffer?.leftAt ? leaveBufferMs - (nowTs - buffer.leftAt) : 0;
    const inLeaveBuffer = !manual && aiCount === 0 && remainingMs > 0;

    let baseState = manual || r.state;
    let guests = manual === 'available' ? 0 : r.guests;
    let short = manual ? STATES[baseState].short : r.short;
    let since = manual ? 'just now' : r.since;
    let leaveCountdown = 0;

    if (!manual && typeof aiCount === 'number') {
      guests = aiCount;
      if (inLeaveBuffer) {
        leaveCountdown = Math.max(1, Math.ceil(remainingMs / 1000));
        baseState = 'left';
        short = `${leaveCountdown}s`;
        since = `Free in ${leaveCountdown}s`;
      } else if (aiCount === 0) {
        baseState = 'available';
        short = 'Free';
        since = 'AI scan';
      } else if (aiCount >= r.seats) {
        baseState = 'eating';
        short = 'Full';
        since = 'AI scan';
      } else {
        baseState = 'seated';
        short = `${aiCount}/${r.seats}`;
        since = 'AI scan';
      }
    }

    // If a waitlist person has booked this table and it is currently empty, mark it Booked
    const bookedParty = waitingList.find((p) => p.table === r.label) || null;
    const isAutoBooked = baseState === 'available' && Boolean(bookedParty);

    const stKey = isAutoBooked ? 'booked' : baseState;
    const displayHolder = isAutoBooked ? bookedParty.name : r.holder || '';
    if (isAutoBooked) {
      short = 'Booked';
      guests = bookedParty.size;
      since = 'Waitlist';
    }

    // Track empty duration for Turnover average across all tables
    const stat = emptyStats[r.label];
    const postBufferEmptySince =
      buffer?.leftAt && nowTs - buffer.leftAt >= leaveBufferMs
        ? buffer.leftAt + leaveBufferMs
        : null;
    const activeEmptySince = stat?.emptySince ?? postBufferEmptySince;
    const currentEmptySecs =
      stKey === 'available' && activeEmptySince
        ? Math.max(0, Math.round((nowTs - activeEmptySince) / 1000))
        : stat?.recordedSecs ?? r.emptySecs ?? 480;

    const st = STATES[stKey];
    const sz = tableSize(r.seats);
    const stateLabel = isAutoBooked
      ? `Booked for ${bookedParty.name} (party of ${bookedParty.size})`
      : manual
        ? st.label + ' (set by manager)'
        : inLeaveBuffer
          ? `Guests left · free in ${leaveCountdown}s (AI)`
          : typeof aiCount === 'number'
            ? st.label + ' (AI)'
            : st.label;

    return {
      label: r.label,
      state: stKey,
      baseState,
      stateLabel,
      seats: r.seats,
      rawX: r.x,
      rawY: r.y,
      x: r.x + '%',
      y: r.y + '%',
      short,
      guests,
      since,
      staff: r.staff,
      holder: displayHolder,
      bookedParty,
      isAutoBooked,
      emptySecs: currentEmptySecs,
      leaveCountdown,
      fill: st.fill,
      text: st.text,
      w: sz[0],
      h: sz[1],
      r: sz[2],
      initials: r.staff === 'Unassigned' ? '-' : 'S' + r.staff.slice(-1),
    };
  });

  const sel = tables.find((t) => t.label === selected) || tables[0];
  const hasManualOverride = Boolean(overrides[sel.label]);
  const setTableState = (key) => setTableOverride(sel.label, key);

  const selectTable = (t) => {
    setSelected(t.label);
    setHolderInput(t.holder || '');
    setHolderSavedMsg('');
  };

  const handleSaveHolder = (e) => {
    e.preventDefault();
    setTableHolder(sel.label, holderInput);
    setHolderSavedMsg(holderInput.trim() ? `Assigned to ${holderInput.trim()}` : 'Holder cleared');
  };

  const handleClearHolder = () => {
    setHolderInput('');
    setTableHolder(sel.label, '');
    setHolderSavedMsg('Holder cleared');
  };

  const handleTableHoverStart = (t) => {
    if (editLayout) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setHoverPreview({ label: t.label, rawX: t.rawX, rawY: t.rawY });
    }, 1000);
  };

  const handleTableHoverEnd = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoverPreview(null);
  };

  const inUse = tables.filter((t) => t.state !== 'available').length;
  const avgEmptySecs = tables.length
    ? Math.round(tables.reduce((sum, t) => sum + t.emptySecs, 0) / tables.length)
    : 0;
  const avgEmptyLabel = formatEmptyDuration(avgEmptySecs);

  const alerts = [];
  tables.forEach((t) => {
    if (t.state === 'clean') alerts.push({ table:t.label, title:'Clear and reset', sub:'Sent to '+t.staff, time:t.since==='just now'?'now':'6:12', timeColor:'#B85A1C', pct:t.since==='just now'?'10%':'100%', bar:'#B85A1C' });
  });
  tables.forEach((t) => {
    if (t.state === 'seated' && t.label === 'T10') alerts.push({ table:'T10', title:'Greet the guests', sub:'Over the 3 min target · Server 4 nearest', time:'3:05', timeColor:'#8A6A35', pct:'100%', bar:'#CFAE6B' });
    if (t.state === 'left') {
      const isBuffer = t.leaveCountdown > 0;
      alerts.push({
        table: t.label,
        title: 'Guests left',
        sub: isBuffer ? 'Marks table free in 10s buffer' : 'Flags for cleaning at 5:00',
        time: isBuffer ? `${t.leaveCountdown}s` : t.since === 'just now' ? '0:00' : '2:30',
        timeColor: '#7A6455',
        pct: isBuffer ? `${Math.round(((10 - t.leaveCountdown) / 10) * 100)}%` : t.since === 'just now' ? '4%' : '50%',
        bar: '#B3A89C',
      });
    }
  });

  const occupancy = Math.round((inUse / tables.length) * 100) + '%';
  const nextParty = waitingList[0] || null;
  const nextPartyTable = nextParty?.table
    ? tables.find((t) => t.label === nextParty.table)
    : null;

  const camObj = cameras.find((c) => c.id === cam) || cameras[0];
  const isActiveLiveCam = camObj?.id === activeCamId && camObj?.type !== 'mock';
  const modalAiPeople = isActiveLiveCam ? liveAiPeople : aiPeople;
  const modalAiBusy = isActiveLiveCam ? liveAiBusy : aiBusy;
  const modalAiMsg = isActiveLiveCam ? liveAiStatus : aiMsg;

  const zones = (camObj?.zones || []).map((z) => {
    const t = tables.find((x) => x.label === z.label);
    const hot = z.label === sel.label;
    return {
      label: z.label, x: z.x + '%', y: z.y + '%', w: z.w + '%', h: z.h + '%',
      fill: t ? t.fill : '#667A45', text: t ? t.text : '#FFFFFF',
      border: hot ? '3px solid #E6CFA1' : '2px dashed rgba(226,211,190,0.7)',
      bg: hot ? 'rgba(230,207,161,0.12)' : 'transparent',
    };
  });

  const people =
    camObj?.type === 'mock'
      ? (PEOPLE[camObj.id] || []).map((p) => ({
          tag: p[0], x: p[1] + '%', y: p[2] + '%', w: p[3] + '%', h: p[4] + '%',
          color: p[5] === 's' ? '#9FC1D4' : '#E6CFA1',
          bg: p[5] === 's' ? 'rgba(159,193,212,0.10)' : 'rgba(230,207,161,0.10)',
        }))
      : modalAiPeople.map((p) => ({
          tag: p.tag, x: p.x + '%', y: p.y + '%', w: p.w + '%', h: p.h + '%',
          color: '#E6CFA1', bg: 'rgba(230,207,161,0.12)',
        }));

  const handleMediaReady = useCallback((el) => {
    mediaElRef.current = el;
  }, []);

  const runLiveAiScan = async () => {
    if (!camObj || camObj.type === 'mock') {
      setAiMsg('Select a PC/USB camera or live stream to scan.');
      return;
    }
    if (isActiveLiveCam) {
      await runGlobalAiScan();
      return;
    }
    setAiBusy(true);
    setAiMsg('Scanning camera...');
    try {
      const res = await scanCameraZones(mediaElRef.current, camObj.zones);
      setAiPeople(res.people);
      applyAiCounts(res.countsByTable);
      setAiMsg(`Detected ${res.people.length} ${res.people.length === 1 ? 'person' : 'people'}`);
    } catch (err) {
      setAiMsg(err?.message || 'AI scan failed.');
    } finally {
      setAiBusy(false);
    }
  };

  // Hover preview lookup
  const hoveredRecCam = hoverPreview ? findRecordingCamera(hoverPreview.label) : null;
  const hoveredZone = hoveredRecCam?.zones?.find((z) => z.label === hoverPreview?.label) || null;
  const previewLeftPct = hoverPreview ? clamp(hoverPreview.rawX, 22, 78) : 50;
  const previewAbove = hoverPreview ? hoverPreview.rawY > 48 : true;

  return (
    <div style={{position:'relative',display:'flex',flexDirection:'column',minHeight:'100vh',fontFamily:'Inter,system-ui,sans-serif',background:'#F6F0E7'}}>
      <Header />
      <main style={{flexGrow:1,width:'100%',maxWidth:1320,margin:'0 auto',padding:32,boxSizing:'border-box',display:'flex',flexDirection:'column',gap:28}}>
        {/* Summary bar */}
        <section aria-label="Service summary" style={{display:'flex',flexWrap:'wrap',alignItems:'flex-end',justifyContent:'space-between',gap:24}}>
          <div style={{flex:'1 1 360px'}}>
            <div style={{fontSize:12,fontWeight:600,letterSpacing:'0.12em',color:'#8A6A35'}}>FRIDAY DINNER SERVICE · 8:42 PM · LIVE FLOOR</div>
            <h1 style={{margin:'10px 0 0',fontFamily:'Fraunces,Georgia,serif',fontSize:38,fontWeight:400,lineHeight:1.15}}>
              The floor is <span style={{fontWeight:600}}>{occupancy} full</span>
            </h1>
            <p style={{margin:'8px 0 0',fontSize:15,color:'#7A6455'}}>
              {alerts.length === 0 ? 'Every table is on track.' : alerts.length === 1 ? '1 table needs attention right now.' : `${alerts.length} tables need attention right now.`}
            </p>
          </div>
          <dl style={{display:'flex',flexWrap:'wrap',margin:0,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:16,boxShadow:'0 1px 2px rgba(59,42,34,0.04), 0 10px 30px rgba(59,42,34,0.06)'}}>
            {[
              ['Turnover (Avg. empty)', avgEmptyLabel],
              ['Waitlist', `${waitingList.length} ${waitingList.length === 1 ? 'party' : 'parties'}`],
            ].map(([dt, dd], i) => (
              <div key={dt} style={{padding:'14px 24px',borderLeft:i>0?'1px solid #EADFCB':undefined}}>
                <dt style={{fontSize:12,color:'#7A6455'}}>{dt}</dt>
                <dd style={{margin:'4px 0 0',fontFamily:'Fraunces,Georgia,serif',fontSize:24,fontWeight:600}}>{dd}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div style={{display:'flex',flexWrap:'wrap',gap:24,alignItems:'flex-start'}}>
          {/* Floor plan */}
          <section aria-label="Floor plan" style={{flex:'2 1 560px',minWidth:0,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:22,boxSizing:'border-box',boxShadow:'0 1px 2px rgba(59,42,34,0.04), 0 12px 36px rgba(59,42,34,0.07)'}}>
            <div style={{display:'flex',flexWrap:'wrap',justifyContent:'space-between',alignItems:'baseline',gap:10,marginBottom:14}}>
              <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:20,fontWeight:600}}>Main Hall</h2>
              <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
                <span style={{fontSize:12,color:'#7A6455'}}>
                  {editLayout ? 'Drag any table to move it' : 'Tap for details · hold hover 1s for camera preview'}
                </span>
                <button
                  onClick={() => {
                    handleTableHoverEnd();
                    setEditLayout((e) => !e);
                  }}
                  aria-pressed={editLayout}
                  style={{
                    minHeight:36,padding:'0 14px',borderRadius:999,
                    border:`1px solid ${editLayout ? '#B85A1C' : '#DCCDB5'}`,
                    background:editLayout ? '#B85A1C' : '#FFFDF9',
                    color:editLayout ? '#FFFFFF' : '#3B2A22',
                    fontSize:12,fontWeight:600
                  }}
                >
                  {editLayout ? 'Done editing' : 'Edit layout'}
                </button>
                <button
                  onClick={() => {
                    setCam(activeCamId || cameras[0]?.id || 'c1');
                    setCamOpen(true);
                  }}
                  style={{minHeight:40,padding:'0 16px',borderRadius:999,border:'1px solid #3B2A22',background:'#3B2A22',color:'#FFFFFF',fontSize:13,fontWeight:600,display:'inline-flex',alignItems:'center',gap:8}}
                >
                  <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 10l5-3v10l-5-3"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>
                  Live cameras
                </button>
              </div>
            </div>
            <div ref={floorRef} style={{position:'relative',width:'100%',aspectRatio:'16/10',background:'#F8F2E8',border:'1px solid #EADFCB',borderRadius:14,overflow:'hidden',touchAction:'none',userSelect:'none'}}>
              <div aria-hidden style={{position:'absolute',left:'6%',right:'22%',top:0,height:6,background:'#E6CFA1',borderRadius:'0 0 4px 4px'}} />
              <div aria-hidden style={{position:'absolute',left:'6%',top:10,fontSize:10,letterSpacing:'0.14em',color:'#8A6A35'}}>WINDOWS</div>
              <div aria-hidden style={{position:'absolute',right:'4%',top:'10%',width:'11%',height:'64%',background:'#EADFCB',borderRadius:12,display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,letterSpacing:'0.14em',color:'#7A6455'}}>BAR</div>
              <div aria-hidden style={{position:'absolute',left:'40%',bottom:0,width:'14%',height:5,background:'#B3A89C',borderRadius:'4px 4px 0 0'}} />
              <div aria-hidden style={{position:'absolute',left:'40%',bottom:9,width:'14%',textAlign:'center',fontSize:10,letterSpacing:'0.14em',color:'#7A6455'}}>ENTRANCE</div>

              {tables.map(t => (
                <button
                  key={t.label}
                  onClick={() => selectTable(t)}
                  onMouseEnter={() => handleTableHoverStart(t)}
                  onMouseLeave={handleTableHoverEnd}
                  onPointerDown={(e) => {
                    selectTable(t);
                    handleTableHoverEnd();
                    if (editLayout) {
                      e.preventDefault();
                      dragTableRef.current = { label: t.label };
                    }
                  }}
                  aria-label={`Table ${t.label}, ${t.stateLabel}${t.holder ? `, held by ${t.holder}` : ''}`}
                  style={{
                    position:'absolute',left:t.x,top:t.y,
                    transform:'translate(-50%,-50%)',
                    width:t.w,height:t.h,borderRadius:t.r,
                    background:t.fill,color:t.text,
                    border:editLayout?'2px dashed #FFFDF9':'none',
                    cursor:editLayout?'grab':'pointer',
                    boxShadow:t.label===selected?'0 0 0 3px #FFFDF9, 0 0 0 6px #3B2A22, 0 10px 22px rgba(59,42,34,0.25)':'0 2px 4px rgba(59,42,34,0.12), 0 8px 18px rgba(59,42,34,0.10)',
                    display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:1,padding:0
                  }}>
                  <span style={{fontSize:14,fontWeight:700}}>{t.label}</span>
                  <span style={{fontSize:10.5,fontWeight:500}}>{t.short}</span>
                  {t.holder && (
                    <span
                      style={{
                        position:'absolute',
                        top:'calc(100% + 4px)',
                        left:'50%',
                        transform:'translateX(-50%)',
                        padding:'1px 7px',
                        borderRadius:999,
                        background:t.isAutoBooked ? '#2E6B7E' : 'rgba(59,42,34,0.88)',
                        color:'#FFFDF9',
                        fontSize:10,
                        fontWeight:600,
                        whiteSpace:'nowrap',
                        maxWidth:104,
                        overflow:'hidden',
                        textOverflow:'ellipsis',
                        pointerEvents:'none',
                      }}
                    >
                      {t.isAutoBooked ? `Booked: ${t.holder}` : t.holder}
                    </span>
                  )}
                </button>
              ))}

              {/* 1-second hover camera preview popup */}
              {hoverPreview && (
                <div
                  style={{
                    position: 'absolute',
                    zIndex: 30,
                    left: previewLeftPct + '%',
                    top: previewAbove ? `calc(${hoverPreview.rawY}% - 46px)` : `calc(${hoverPreview.rawY}% + 46px)`,
                    transform: previewAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
                    width: 248,
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    className="hover-preview"
                    style={{
                      background: '#2A201B',
                      color: '#FFFFFF',
                      borderRadius: 14,
                      border: '1px solid rgba(230,207,161,0.38)',
                      boxShadow: '0 18px 42px rgba(24,16,12,0.45)',
                      overflow: 'hidden',
                    }}
                  >
                    {hoveredRecCam ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', borderBottom: '1px solid rgba(230,207,161,0.18)', fontSize: 11 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#F3C9A6' }}>
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#E0763A', display: 'inline-block' }} />
                            LIVE · {hoverPreview.label}
                          </span>
                          <span style={{ color: '#C2AE98', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 135 }}>
                            {hoveredRecCam.name}
                          </span>
                        </div>
                        <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', background: '#1E1612', overflow: 'hidden' }}>
                          <CameraFeed
                            camera={hoveredRecCam}
                            sharedStream={hoveredRecCam.id === activeCamId ? liveStream : null}
                          />
                          {hoveredZone && (
                            <div
                              style={{
                                position: 'absolute',
                                zIndex: 2,
                                left: hoveredZone.x + '%',
                                top: hoveredZone.y + '%',
                                width: hoveredZone.w + '%',
                                height: hoveredZone.h + '%',
                                border: '2px dashed #E6CFA1',
                                borderRadius: 4,
                                background: 'rgba(230,207,161,0.12)',
                              }}
                            />
                          )}
                        </div>
                      </>
                    ) : (
                      <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(230,207,161,0.14)', color: '#E6CFA1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg aria-hidden width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
                            <path d="M10.66 5H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        </span>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#FFFFFF' }}>Table {hoverPreview.label}</div>
                          <div style={{ fontSize: 11.5, color: '#C2AE98', marginTop: 2 }}>
                            There is no camera recording this table.
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:14}}>
              {LEGEND.map(([color,label]) => (
                <span key={label} style={{display:'inline-flex',alignItems:'center',gap:6,padding:'5px 12px',borderRadius:999,background:'#F3EEE3',fontSize:12}}>
                  <span style={{width:9,height:9,borderRadius:'50%',background:color,display:'inline-block'}} />{label}
                </span>
              ))}
            </div>
          </section>

          {/* Sidebar */}
          <aside style={{flex:'1 1 300px',minWidth:0,display:'flex',flexDirection:'column',gap:20}}>
            {/* Selected table */}
            <section aria-label="Selected table" style={{background:'#3B2A22',color:'#FFFFFF',borderRadius:20,padding:22,boxShadow:'0 12px 36px rgba(59,42,34,0.22)'}}>
              <div style={{display:'flex',alignItems:'center',gap:14}}>
                <span style={{width:52,height:52,borderRadius:14,background:sel.fill,color:sel.text,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:16}}>{sel.label}</span>
                <div>
                  <div style={{fontFamily:'Fraunces,Georgia,serif',fontSize:20,fontWeight:600}}>Table {sel.label}</div>
                  <div style={{fontSize:13,color:'#E2D3BE',marginTop:2}}>{sel.stateLabel}</div>
                </div>
              </div>
              <div style={{display:'flex',marginTop:18,borderTop:'1px solid rgba(230,207,161,0.25)',paddingTop:14}}>
                <div style={{flex:1}}><div style={{fontSize:11,color:'#C2AE98'}}>Seats</div><div style={{fontSize:16,fontWeight:600,marginTop:2}}>{sel.seats}</div></div>
                <div style={{flex:1}}><div style={{fontSize:11,color:'#C2AE98'}}>Guests</div><div style={{fontSize:16,fontWeight:600,marginTop:2}}>{sel.guests}</div></div>
                <div style={{flex:1.4}}><div style={{fontSize:11,color:'#C2AE98'}}>In this state</div><div style={{fontSize:16,fontWeight:600,marginTop:2}}>{sel.since}</div></div>
              </div>

              {/* Waitlist booking banner if assigned */}
              {sel.bookedParty && (
                <div style={{marginTop:14,padding:'12px 14px',borderRadius:12,background:'rgba(46,107,126,0.32)',border:'1px solid rgba(159,193,212,0.4)'}}>
                  <div style={{fontSize:11,letterSpacing:'0.08em',color:'#9FC1D4',fontWeight:700}}>WAITLIST BOOKING</div>
                  <div style={{fontSize:13,marginTop:4}}>
                    <strong>{sel.bookedParty.name}</strong> (party of {sel.bookedParty.size}) {sel.isAutoBooked ? '— table ready & booked' : '— queued for this table'}
                  </div>
                  <div style={{display:'flex',gap:8,marginTop:10}}>
                    <button
                      type="button"
                      onClick={() => seatWaitlistParty(sel.bookedParty.id, sel.label)}
                      style={{flex:1,minHeight:34,border:'none',borderRadius:8,background:'#E6CFA1',color:'#3B2A22',fontSize:12,fontWeight:700}}
                    >
                      Seat {sel.bookedParty.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => assignWaitlistTable(sel.bookedParty.id, '')}
                      style={{minHeight:34,padding:'0 10px',border:'1px solid rgba(230,207,161,0.4)',borderRadius:8,background:'transparent',color:'#E2D3BE',fontSize:12}}
                    >
                      Unassign
                    </button>
                  </div>
                </div>
              )}

              {/* Guest / Group Holder Assignment */}
              <form onSubmit={handleSaveHolder} style={{marginTop:16,borderTop:'1px solid rgba(230,207,161,0.25)',paddingTop:14}}>
                <div style={{fontSize:11,letterSpacing:'0.1em',color:'#C2AE98'}}>HELD BY / GUEST NAME</div>
                <div style={{display:'flex',gap:6,marginTop:8}}>
                  <input
                    type="text"
                    value={holderInput}
                    onChange={(e) => { setHolderInput(e.target.value); setHolderSavedMsg(''); }}
                    placeholder="Assign guest or group..."
                    style={{
                      flex:1,minHeight:38,padding:'0 10px',borderRadius:10,
                      border:'1px solid rgba(230,207,161,0.35)',background:'rgba(255,255,255,0.08)',
                      color:'#FFFFFF',fontSize:13,fontFamily:'inherit'
                    }}
                  />
                  <button type="submit" style={{minHeight:38,padding:'0 12px',borderRadius:10,border:'none',background:'#E6CFA1',color:'#3B2A22',fontSize:12,fontWeight:700}}>
                    Save
                  </button>
                  {sel.holder && !sel.isAutoBooked && (
                    <button type="button" onClick={handleClearHolder} style={{minHeight:38,padding:'0 10px',borderRadius:10,border:'1px solid rgba(230,207,161,0.35)',background:'transparent',color:'#E2D3BE',fontSize:12}}>
                      Clear
                    </button>
                  )}
                </div>
                {holderSavedMsg && <div style={{fontSize:11,color:'#E6CFA1',marginTop:6}}>{holderSavedMsg}</div>}
              </form>

              <div style={{display:'flex',alignItems:'center',gap:10,marginTop:14,fontSize:13,color:'#E2D3BE'}}>
                <span style={{width:28,height:28,borderRadius:'50%',background:'rgba(230,207,161,0.22)',color:'#E6CFA1',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700}}>{sel.initials}</span>
                {sel.staff}
                <button onClick={() => { setCam(findCamForTable(sel.label)); setCamOpen(true); }} style={{marginLeft:'auto',minHeight:36,padding:'0 12px',borderRadius:999,border:'1px solid rgba(230,207,161,0.45)',background:'transparent',color:'#E6CFA1',fontSize:12,fontWeight:600}}>View on camera</button>
              </div>
              <div style={{marginTop:18,borderTop:'1px solid rgba(230,207,161,0.25)',paddingTop:14}}>
                <div style={{fontSize:11,letterSpacing:'0.1em',color:'#C2AE98'}}>MANAGER OVERRIDE</div>
                <div role="group" aria-label="Set table status" style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:10}}>
                  {Object.entries(STATES)
                    .filter(([k]) => k !== 'booked')
                    .map(([k,st]) => (
                      <button key={k} onClick={() => setTableState(k)}
                        aria-pressed={sel.state===k}
                        style={{
                          minHeight:36,padding:'0 12px',borderRadius:999,
                          border:`1px solid ${sel.state===k?'#E6CFA1':'rgba(230,207,161,0.30)'}`,
                          background:sel.state===k?'rgba(230,207,161,0.22)':'transparent',
                          color:'#FFFFFF',fontSize:12,fontWeight:500,
                          display:'inline-flex',alignItems:'center',gap:6
                        }}>
                        <span style={{width:8,height:8,borderRadius:'50%',background:st.fill,display:'inline-block'}} />{st.name}
                      </button>
                    ))}
                </div>
                <button onClick={() => setTableState('available')} style={{marginTop:14,width:'100%',minHeight:46,border:'none',borderRadius:12,background:'#E6CFA1',color:'#3B2A22',fontSize:14,fontWeight:700}}>
                  {sel.state==='available' ? 'Table is clear' : 'Clear table (set to Available)'}
                </button>
                {hasManualOverride && (
                  <button
                    onClick={() => clearTableOverride(sel.label)}
                    style={{marginTop:8,width:'100%',minHeight:38,border:'1px solid rgba(230,207,161,0.45)',borderRadius:12,background:'transparent',color:'#E6CFA1',fontSize:13,fontWeight:600}}
                  >
                    Resume live AI status
                  </button>
                )}
                <div style={{fontSize:11,color:'#C2AE98',marginTop:8,textAlign:'center'}}>Manual changes are logged with your name and time.</div>
              </div>
            </section>

            {/* Up next */}
            <section aria-label="Up next" style={{background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:22,boxShadow:'0 1px 2px rgba(59,42,34,0.04), 0 10px 30px rgba(59,42,34,0.05)'}}>
              <div style={{fontSize:11,fontWeight:600,letterSpacing:'0.14em',color:'#8A6A35'}}>UP NEXT</div>
              {alerts.length === 0
                ? <div style={{padding:'14px 0 0',fontSize:14,color:'#7A6455'}}>All tables are on track.</div>
                : alerts.map((a,i) => (
                  <div key={i} style={{padding:'14px 0 4px'}}>
                    <div style={{display:'flex',alignItems:'baseline',gap:12}}>
                      <span style={{width:40,flexShrink:0,fontFamily:'Fraunces,Georgia,serif',fontSize:19,fontWeight:600}}>{a.table}</span>
                      <span style={{flexGrow:1,fontSize:14,fontWeight:500}}>{a.title}</span>
                      <span style={{fontSize:13,fontWeight:600,color:a.timeColor,fontVariantNumeric:'tabular-nums'}}>{a.time}</span>
                    </div>
                    <div style={{margin:'8px 0 0 52px',height:4,borderRadius:999,background:'#F0E7D8',overflow:'hidden'}}>
                      <div style={{width:a.pct,height:'100%',borderRadius:999,background:a.bar}} />
                    </div>
                    <div style={{margin:'6px 0 0 52px',fontSize:12,color:'#7A6455'}}>{a.sub}</div>
                  </div>
                ))
              }
              <div style={{height:1,background:'#F0E7D8',margin:'18px 0'}} />
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline'}}>
                <div style={{fontSize:11,fontWeight:600,letterSpacing:'0.14em',color:'#8A6A35'}}>
                  AT THE DOOR · {waitingList.length} {waitingList.length === 1 ? 'PARTY' : 'PARTIES'}
                </div>
                <Link to="/waitlist" style={{fontSize:13,fontWeight:600,textDecoration:'none'}}>Waitlist</Link>
              </div>
              <div aria-label="Party sizes in queue order" style={{display:'flex',gap:8,marginTop:14,flexWrap:'wrap'}}>
                {waitingList.map((p,i) => (
                  <span key={p.id || `${p.name}-${i}`} style={{width:34,height:34,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:600,background:i===0?'#3B2A22':'#FFFDF9',color:i===0?'#FFFFFF':'#3B2A22',border:`1px solid ${i===0?'#3B2A22':'#E6CFA1'}`}}>{p.size}</span>
                ))}
              </div>
              {nextParty ? (
                <>
                  <div style={{marginTop:14,fontSize:14}}>
                    <strong style={{fontWeight:600}}>{nextParty.name}, party of {nextParty.size}</strong>{' '}
                    <span style={{color:'#7A6455'}}>· waiting {nextParty.waited} min</span>
                  </div>
                  <div style={{marginTop:4,fontSize:13,fontWeight:500,color:nextPartyTable?.isAutoBooked ? '#2E6B7E' : '#8A6A35'}}>
                    {nextParty.table
                      ? nextPartyTable?.isAutoBooked
                        ? `${nextParty.table} is empty & booked for ${nextParty.name}`
                        : `Assigned ${nextParty.table} (currently ${nextPartyTable?.state || 'busy'})`
                      : 'No table assigned yet'}
                  </div>
                </>
              ) : (
                <div style={{marginTop:14,fontSize:13,color:'#7A6455'}}>No parties waiting at the door.</div>
              )}
            </section>
          </aside>
        </div>
      </main>

      {/* Camera modal */}
      {camOpen && (
        <div style={{position:'fixed',inset:0,zIndex:50,background:'rgba(32,22,17,0.62)',backdropFilter:'blur(6px)',WebkitBackdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:24,boxSizing:'border-box'}}>
          <section role="dialog" aria-modal aria-label="Live camera feed" style={{width:'100%',maxWidth:900,background:'#2A201B',color:'#FFFFFF',borderRadius:22,border:'1px solid rgba(230,207,161,0.25)',boxShadow:'0 30px 80px rgba(0,0,0,0.45)',padding:20,boxSizing:'border-box'}}>
            <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12}}>
              <div style={{display:'flex',alignItems:'center',gap:10}}>
                <span style={{display:'inline-flex',alignItems:'center',gap:6,padding:'4px 10px',borderRadius:999,background:'rgba(184,90,28,0.25)',color:'#F3C9A6',fontSize:11,fontWeight:700,letterSpacing:'0.08em'}}>
                  <span style={{width:7,height:7,borderRadius:'50%',background:'#E0763A',display:'inline-block'}} />LIVE
                </span>
                <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:20,fontWeight:600}}>{camObj?.name}</h2>
              </div>
              <div style={{display:'flex',alignItems:'center',gap:10}}>
                <button onClick={runLiveAiScan} disabled={modalAiBusy} style={{minHeight:36,padding:'0 14px',borderRadius:999,border:'1px solid #667A45',background:'#667A45',color:'#FFFFFF',fontSize:12,fontWeight:600}}>
                  {modalAiBusy ? 'Scanning...' : 'AI Scan Tables'}
                </button>
                <button onClick={() => setCamOpen(false)} aria-label="Close camera view" style={{width:40,height:40,borderRadius:'50%',border:'1px solid rgba(230,207,161,0.35)',background:'transparent',color:'#FFFFFF',fontSize:18,display:'flex',alignItems:'center',justifyContent:'center'}}>
                  <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
                </button>
              </div>
            </div>
            <div role="group" aria-label="Choose camera" style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:14}}>
              {cameras.map(c => (
                <button key={c.id} onClick={() => { setCam(c.id); setAiPeople([]); setAiMsg(''); }} aria-pressed={c.id===camObj?.id}
                  style={{minHeight:36,padding:'0 14px',borderRadius:999,border:`1px solid ${c.id===camObj?.id?'#E6CFA1':'rgba(230,207,161,0.30)'}`,background:c.id===camObj?.id?'rgba(230,207,161,0.22)':'transparent',color:'#FFFFFF',fontSize:13}}>
                  {c.name}
                </button>
              ))}
            </div>
            <div style={{position:'relative',width:'100%',aspectRatio:'16/9',marginTop:14,borderRadius:14,overflow:'hidden',background:'#3A2C25'}}>
              <CameraFeed
                camera={camObj}
                onMediaReady={handleMediaReady}
                sharedStream={camObj?.id === activeCamId ? liveStream : null}
              />
              <div style={{position:'absolute',left:12,top:10,zIndex:2,padding:'2px 8px',borderRadius:6,background:'rgba(42,32,27,0.72)',fontSize:11,color:'#E2D3BE',fontFamily:'ui-monospace,Menlo,monospace'}}>
                {camObj?.code} · {modalAiMsg || (camObj?.type==='device'?'LIVE PC/USB':'20:42:17')}
              </div>
              {zones.map(z => (
                <div key={z.label} style={{position:'absolute',zIndex:2,left:z.x,top:z.y,width:z.w,height:z.h,border:z.border,borderRadius:6,background:z.bg}}>
                  <span style={{position:'absolute',left:6,top:4,padding:'1px 6px',borderRadius:4,background:z.fill,color:z.text,fontSize:11,fontWeight:700}}>{z.label}</span>
                </div>
              ))}
              {people.map((p,i) => (
                <div key={i} style={{position:'absolute',zIndex:2,left:p.x,top:p.y,width:p.w,height:p.h,border:`2px solid ${p.color}`,borderRadius:4,background:p.bg}}>
                  <span style={{position:'absolute',left:-2,top:-18,padding:'1px 5px',borderRadius:3,background:p.color,color:'#2A201B',fontSize:10,fontWeight:700,whiteSpace:'nowrap'}}>{p.tag}</span>
                </div>
              ))}
            </div>
            <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12,marginTop:14}}>
              <div style={{display:'flex',flexWrap:'wrap',gap:14,fontSize:12,color:'#E2D3BE'}}>
                {[['#E6CFA1','Guest'],['#9FC1D4','Staff']].map(([c,l]) => (
                  <span key={l} style={{display:'inline-flex',alignItems:'center',gap:6}}><span style={{width:12,height:12,border:`2px solid ${c}`,borderRadius:3,display:'inline-block'}} />{l}</span>
                ))}
                <span style={{display:'inline-flex',alignItems:'center',gap:6}}><span style={{width:12,height:12,border:'2px dashed #E2D3BE',borderRadius:3,display:'inline-block'}} />Table zone</span>
              </div>
              <div style={{fontSize:12,color:'#C2AE98'}}>Privacy view: people shown as boxes only. Nothing is recorded.</div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}