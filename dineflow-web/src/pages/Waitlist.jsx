import { useState } from 'react';
import Header from '../components/Header';
import { useLiveCamera } from '../context/useLiveCamera';

const VIEWS = [
  { id:'waiting',  label:'Parties waiting', dot:'#CFAE6B', hint:'Assign tables & manage queue', bg:'#F8EED9', bord:'#E8D3A6' },
  { id:'holders',  label:'Table holders',   dot:'#3B2A22', hint:'Assign or rename guests on tables', bg:'#F3ECE2', bord:'#DDD0BD' },
  { id:'free',     label:'Free tables now', dot:'#667A45', hint:'Empty unbooked tables ready now', bg:'#EEF1E4', bord:'#D3DBBF' },
  { id:'cleaning', label:'Being cleaned',   dot:'#B85A1C', hint:'Tables blocking the queue', bg:'#F7E4D6', bord:'#E8C1A3' },
  { id:'avg',      label:'Avg. wait today', dot:'#6F5444', hint:'How waits change by hour', bg:'#F0E8E2', bord:'#DCCBBE' },
];

const EST = (size, pos) => ((size <= 2 ? 6 : size <= 4 ? 10 : 18) + pos * 3) + ' min';

export default function Waitlist() {
  const {
    floorTables,
    setTableHolder,
    waitlistParties: parties,
    assignWaitlistTable,
    updateWaitlistParty,
    addWaitlistParty,
    removeWaitlistParty,
    seatWaitlistParty,
    overrides,
    setTableOverride,
    aiResults,
    aiBuffers,
    nowTs,
    leaveBufferMs,
  } = useLiveCamera();

  const [view, setView] = useState('waiting');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [name, setNameV] = useState('');
  const [phone, setPhone] = useState('');
  const [size, setSize] = useState(2);
  const [assignedTable, setAssignedTable] = useState('');
  const [toasts, setToasts] = useState([]);
  const [draftHolders, setDraftHolders] = useState({});

  const toast = (title, sub, color) => {
    const id = Date.now() + Math.random();
    setToasts(ts => [...ts, {id,title,sub,color}]);
    setTimeout(() => setToasts(ts => ts.filter(x => x.id !== id)), 4000);
  };

  const active = parties.filter((p) => p.status !== 'seated');

  // Resolve live state of each table (matching Floor Map logic)
  const liveTables = floorTables.map((t) => {
    const manual = overrides[t.label];
    const aiCount = aiResults[t.label];
    const buffer = aiBuffers[t.label];
    const remainingMs = buffer?.leftAt ? leaveBufferMs - (nowTs - buffer.leftAt) : 0;
    const inLeaveBuffer = !manual && aiCount === 0 && remainingMs > 0;

    let baseState = manual || t.state;
    if (!manual && typeof aiCount === 'number') {
      baseState = inLeaveBuffer
        ? 'left'
        : aiCount === 0
          ? 'available'
          : aiCount >= t.seats
            ? 'eating'
            : 'seated';
    }
    const bookedParty = active.find((p) => p.table === t.label) || null;
    const isAutoBooked = baseState === 'available' && Boolean(bookedParty);
    const state = isAutoBooked ? 'booked' : baseState;

    return {
      ...t,
      baseState,
      state,
      bookedParty,
      isAutoBooked,
      displayHolder: isAutoBooked ? bookedParty.name : t.holder,
    };
  });

  const freeTables = liveTables.filter((t) => t.state === 'available');
  const cleaningTables = liveTables.filter((t) => t.state === 'clean');
  const heldCount = liveTables.filter((t) => Boolean(t.displayHolder)).length;

  const queue = active.map((p, idx) => {
    const assignedObj = p.table ? liveTables.find((t) => t.label === p.table) : null;
    const isBookedNow = Boolean(assignedObj?.isAutoBooked && assignedObj.bookedParty?.id === p.id);
    const notified = p.status === 'notified';

    let statusText = 'No table assigned';
    let statusColor = '#7A6455';
    if (isBookedNow) {
      statusText = notified ? `${p.table} booked · SMS sent` : `${p.table} empty · Booked on floor map`;
      statusColor = '#2E6B7E';
    } else if (p.table && assignedObj) {
      statusText = `${p.table} assigned · currently ${assignedObj.state}`;
      statusColor = assignedObj.state === 'clean' ? '#B85A1C' : '#8A6A35';
    }

    return {
      p,
      idx,
      isBookedNow,
      notified,
      circleBg: idx === 0 ? '#3B2A22' : '#FFFDF9',
      circleText: idx === 0 ? '#FFFFFF' : '#3B2A22',
      circleBorder: idx === 0 ? '#3B2A22' : '#E6CFA1',
      statusText,
      statusColor,
    };
  });

  const freeRows = freeTables.map((t) => {
    const match = active.find((p) => !p.table && p.size <= t.seats) || active.find((p) => p.size <= t.seats) || null;
    return { ...t, match };
  });

  const hv = [['6 PM',4],['7 PM',7],['8 PM',12],['9 PM',16],['10 PM',11]];

  const counts = {
    waiting: active.length,
    holders: `${heldCount}/${liveTables.length}`,
    free: freeTables.length,
    cleaning: cleaningTables.length,
    avg: '12 min',
  };

  return (
    <div style={{position:'relative',display:'flex',flexDirection:'column',minHeight:'100vh',fontFamily:'Inter,system-ui,sans-serif',background:'#F6F0E7'}}>
      <Header />
      <main style={{flexGrow:1,width:'100%',maxWidth:1320,margin:'0 auto',padding:32,boxSizing:'border-box',display:'flex',flexDirection:'column',gap:24}}>
        <div style={{display:'flex',flexWrap:'wrap',alignItems:'flex-end',justifyContent:'space-between',gap:16}}>
          <div>
            <div style={{fontSize:12,fontWeight:600,letterSpacing:'0.12em',color:'#8A6A35'}}>HOST DESK · MAIN HALL · LIVE SYNC</div>
            <h1 style={{margin:'8px 0 0',fontFamily:'Fraunces,Georgia,serif',fontSize:34,fontWeight:400}}>Waitlist</h1>
          </div>
          <button onClick={() => setDrawerOpen(true)} style={{minHeight:46,padding:'0 22px',border:'none',borderRadius:999,background:'#3B2A22',color:'#FFFFFF',fontSize:14,fontWeight:600,display:'inline-flex',alignItems:'center',gap:8,boxShadow:'0 8px 20px rgba(59,42,34,0.22)'}}>
            <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Add party
          </button>
        </div>

        <div style={{display:'flex',flexWrap:'wrap',gap:24,alignItems:'flex-start'}}>
          {/* Tab cards */}
          <div role="tablist" aria-label="Waitlist views" style={{flex:'1 1 260px',minWidth:0,display:'flex',flexDirection:'column',gap:12}}>
            {VIEWS.map(v => {
              const on = view===v.id;
              return (
                <button key={v.id} role="tab" aria-selected={on} onClick={() => setView(v.id)}
                  style={{textAlign:'left',width:'100%',padding:'16px 18px',borderRadius:16,background:v.bg,border:on?`2px solid ${v.dot}`:`1px solid ${v.bord}`,boxShadow:on?'0 12px 30px rgba(59,42,34,0.12)':'none',color:'#3B2A22',display:'flex',alignItems:'center',gap:14}}>
                  <div style={{flexGrow:1}}>
                    <div style={{display:'flex',alignItems:'center',gap:6,fontSize:12,color:'#5E4A3F'}}><span style={{width:8,height:8,borderRadius:'50%',background:v.dot,display:'inline-block'}} />{v.label}</div>
                    <div style={{fontFamily:'Fraunces,Georgia,serif',fontSize:30,fontWeight:600,marginTop:4}}>{counts[v.id]}</div>
                    <div style={{fontSize:12,color:'#7A6455',marginTop:2}}>{v.hint}</div>
                  </div>
                  <svg aria-hidden width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={on?'#3B2A22':'transparent'} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6"/></svg>
                </button>
              );
            })}
          </div>

          {/* Panel */}
          <section role="tabpanel" style={{flex:'3 1 560px',minWidth:0,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:24,boxSizing:'border-box',boxShadow:'0 1px 2px rgba(59,42,34,0.04), 0 12px 36px rgba(59,42,34,0.07)',minHeight:420}}>
            {view==='waiting' && (
              <>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:8}}>
                  <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:22,fontWeight:600}}>Queue</h2>
                  <span style={{fontSize:12,color:'#7A6455'}}>Assigning an empty table marks it Booked on Floor map</span>
                </div>
                {queue.map(q => (
                  <div key={q.p.id} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:12,padding:'14px 0',borderTop:'1px solid #F0E7D8'}}>
                    <span style={{width:40,height:40,borderRadius:'50%',background:q.circleBg,color:q.circleText,border:`1px solid ${q.circleBorder}`,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:600,fontSize:14,flexShrink:0}}>{q.p.size}</span>
                    <div style={{flex:'1 1 160px',minWidth:0}}>
                      <div style={{fontSize:15,fontWeight:600}}>{q.p.name}</div>
                      <div style={{fontSize:12,color:'#7A6455',marginTop:2}}>Waiting {q.p.waited} min · est. {q.isBookedNow ? 'now' : EST(q.p.size, q.idx)}</div>
                      <div style={{fontSize:12,fontWeight:600,color:q.statusColor,marginTop:3}}>{q.statusText}</div>
                    </div>

                    {/* Assigned table dropdown */}
                    <label style={{display:'flex',flexDirection:'column',gap:3,fontSize:11,fontWeight:600,color:'#7A6455'}}>
                      Table
                      <select
                        value={q.p.table || ''}
                        onChange={(e) => {
                          const nextTbl = e.target.value;
                          assignWaitlistTable(q.p.id, nextTbl);
                          const tblObj = liveTables.find((t) => t.label === nextTbl);
                          if (!nextTbl) {
                            toast(`${q.p.name} unassigned`, 'Table booking removed', '#7A6455');
                          } else if (tblObj?.baseState === 'available') {
                            toast(`${nextTbl} booked for ${q.p.name}`, 'Marked Booked on Floor map', '#2E6B7E');
                          } else {
                            toast(`${nextTbl} assigned to ${q.p.name}`, `Will mark Booked once ${nextTbl} is empty`, '#8A6A35');
                          }
                        }}
                        style={{minHeight:36,padding:'0 10px',border:'1px solid #DCCDB5',borderRadius:10,fontSize:13,fontFamily:'inherit',background:'#FFFFFF',color:'#3B2A22'}}
                      >
                        <option value="">Unassigned</option>
                        {liveTables.map((t) => (
                          <option key={t.label} value={t.label}>
                            {t.label} ({t.seats}p · {t.baseState === 'available' ? 'Empty' : t.baseState})
                          </option>
                        ))}
                      </select>
                    </label>

                    <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                      {q.p.table && !q.notified && (
                        <button
                          onClick={() => {
                            updateWaitlistParty(q.p.id, { status: 'notified' });
                            toast(`SMS sent to ${q.p.name}`, `Table ${q.p.table} assigned for party of ${q.p.size}`, '#8A6A35');
                          }}
                          style={{minHeight:36,padding:'0 12px',borderRadius:999,border:'1px solid #DCCDB5',background:'#FFFDF9',color:'#3B2A22',fontSize:12,fontWeight:600}}
                        >
                          Notify
                        </button>
                      )}
                      {q.p.table && (
                        <button
                          onClick={() => {
                            seatWaitlistParty(q.p.id, q.p.table);
                            toast(`${q.p.name} seated at ${q.p.table}`, 'Floor map & table holder updated', '#667A45');
                          }}
                          style={{minHeight:36,padding:'0 14px',borderRadius:999,border:'none',background:'#3B2A22',color:'#FFFFFF',fontSize:12,fontWeight:600}}
                        >
                          Seat at {q.p.table}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          removeWaitlistParty(q.p.id);
                          toast(`${q.p.name} removed`, 'Queue updated', '#7A6455');
                        }}
                        style={{minHeight:36,padding:'0 12px',borderRadius:999,border:'1px solid #E8C1A3',background:'#F7E4D6',color:'#B85A1C',fontSize:12,fontWeight:600}}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
                {queue.length === 0 && <p style={{margin:'16px 0 0',fontSize:14,color:'#7A6455'}}>No parties waiting in the queue.</p>}
              </>
            )}

            {view==='holders' && (
              <>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:8}}>
                  <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:22,fontWeight:600}}>Table holders</h2>
                  <span style={{fontSize:12,color:'#7A6455'}}>Changes sync instantly to Floor map & Staff app</span>
                </div>
                {liveTables.map((t) => {
                  const val = draftHolders[t.label] !== undefined ? draftHolders[t.label] : t.displayHolder;
                  const stateColors = { available:'#667A45', booked:'#2E6B7E', seated:'#CFAE6B', eating:'#6F5444', left:'#B3A89C', clean:'#B85A1C' };
                  const badgeBg = stateColors[t.state] || '#6F5444';
                  const badgeColor = t.state === 'seated' || t.state === 'left' ? '#3B2A22' : '#FFFFFF';
                  return (
                    <div key={t.label} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:12,padding:'12px 0',borderTop:'1px solid #F0E7D8'}}>
                      <span style={{width:44,height:44,borderRadius:12,background:badgeBg,color:badgeColor,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:14,flexShrink:0}}>
                        {t.label}
                      </span>
                      <div style={{minWidth:84}}>
                        <div style={{fontSize:13,fontWeight:600}}>{t.seats} seats</div>
                        <div style={{fontSize:11.5,color:'#7A6455',textTransform:'capitalize'}}>{t.state}</div>
                      </div>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => setDraftHolders((d) => ({ ...d, [t.label]: e.target.value }))}
                        placeholder="Assign guest or group name..."
                        style={{flex:'1 1 180px',minHeight:38,padding:'0 12px',border:'1px solid #DCCDB5',borderRadius:10,fontSize:13,fontFamily:'inherit',background:'#FFFFFF'}}
                      />
                      <button
                        onClick={() => {
                          setTableHolder(t.label, val);
                          setDraftHolders((d) => {
                            const next = { ...d };
                            delete next[t.label];
                            return next;
                          });
                          toast(`${t.label} updated`, val.trim() ? `Assigned to ${val.trim()}` : 'Table holder cleared', '#667A45');
                        }}
                        style={{minHeight:38,padding:'0 14px',borderRadius:999,border:'none',background:'#3B2A22',color:'#FFFFFF',fontSize:12,fontWeight:600}}
                      >
                        Save
                      </button>
                      {t.holder && (
                        <button
                          onClick={() => {
                            setTableHolder(t.label, '');
                            setDraftHolders((d) => {
                              const next = { ...d };
                              delete next[t.label];
                              return next;
                            });
                            toast(`${t.label} cleared`, 'Removed assigned name', '#7A6455');
                          }}
                          style={{minHeight:38,padding:'0 12px',borderRadius:999,border:'1px solid #DCCDB5',background:'#FFFDF9',color:'#3B2A22',fontSize:12,fontWeight:600}}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  );
                })}
              </>
            )}

            {view==='free' && (
              <>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:8}}>
                  <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:22,fontWeight:600}}>Free tables</h2>
                  <span style={{fontSize:12,color:'#7A6455'}}>Empty tables without a waitlist booking</span>
                </div>
                {freeRows.map(t => (
                  <div key={t.label} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:14,padding:'14px 0',borderTop:'1px solid #F0E7D8'}}>
                    <span style={{width:48,height:48,borderRadius:14,background:'#667A45',color:'#FFFFFF',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,flexShrink:0}}>{t.label}</span>
                    <div style={{flex:'1 1 180px'}}>
                      <div style={{fontSize:15,fontWeight:600}}>{t.seats} seats · {t.since}</div>
                      <div style={{fontSize:12,color:'#7A6455',marginTop:2}}>{t.match ? `Best match: ${t.match.name}, party of ${t.match.size}` : 'No waiting party fits this table'}</div>
                    </div>
                    {t.match && (
                      <div style={{display:'flex',gap:8}}>
                        <button
                          onClick={() => {
                            assignWaitlistTable(t.match.id, t.label);
                            toast(`${t.label} booked for ${t.match.name}`, 'Marked Booked on Floor map', '#2E6B7E');
                          }}
                          style={{minHeight:38,padding:'0 14px',borderRadius:999,border:'1px solid #2E6B7E',background:'#FFFFFF',color:'#2E6B7E',fontSize:13,fontWeight:600}}
                        >
                          Book for {t.match.name}
                        </button>
                        <button
                          onClick={() => {
                            seatWaitlistParty(t.match.id, t.label);
                            toast(`${t.match.name} seated at ${t.label}`, `Party of ${t.match.size} · table holder updated`, '#667A45');
                          }}
                          style={{minHeight:38,padding:'0 16px',borderRadius:999,border:'none',background:'#3B2A22',color:'#FFFFFF',fontSize:13,fontWeight:600}}
                        >
                          Seat now
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {freeRows.length === 0 && <p style={{margin:'16px 0 0',fontSize:14,color:'#7A6455'}}>All empty tables are already booked or occupied.</p>}
              </>
            )}

            {view==='cleaning' && (
              <>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:8}}>
                  <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:22,fontWeight:600}}>Being cleaned</h2>
                  <span style={{fontSize:12,color:'#7A6455'}}>Clearing a table auto-books it if assigned in waitlist</span>
                </div>
                {cleaningTables.length === 0
                  ? <p style={{margin:'16px 0 0',fontSize:14,color:'#7A6455'}}>No tables are waiting to be cleaned.</p>
                  : cleaningTables.map((ct) => (
                    <div key={ct.label} style={{display:'flex',flexWrap:'wrap',gap:18,alignItems:'center',padding:18,marginTop:8,borderRadius:16,background:'#F7E4D6',border:'1px solid #E8C1A3'}}>
                      <span style={{width:56,height:56,borderRadius:16,background:'#B85A1C',color:'#FFFFFF',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:16}}>{ct.label}</span>
                      <div style={{flex:'1 1 200px'}}>
                        <div style={{fontSize:16,fontWeight:600}}>Needs cleaning · {ct.since}</div>
                        <div style={{fontSize:13,color:'#6A5244',marginTop:4}}>
                          {ct.staff} assigned{ct.bookedParty ? ` · Next: ${ct.bookedParty.name}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setTableOverride(ct.label, 'available');
                          toast(
                            `${ct.label} is clean`,
                            ct.bookedParty ? `Automatically booked for ${ct.bookedParty.name}` : 'Table is available',
                            ct.bookedParty ? '#2E6B7E' : '#667A45'
                          );
                        }}
                        style={{minHeight:42,padding:'0 18px',borderRadius:999,border:'none',background:'#3B2A22',color:'#FFFFFF',fontSize:13,fontWeight:600}}
                      >
                        Mark as cleaned
                      </button>
                    </div>
                  ))
                }
              </>
            )}

            {view==='avg' && (
              <>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:8}}>
                  <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:22,fontWeight:600}}>Average wait by hour</h2>
                  <span style={{fontSize:12,color:'#7A6455'}}>Today, sample data</span>
                </div>
                <div role="img" aria-label="Average wait by hour chart" style={{display:'flex',alignItems:'flex-end',gap:18,height:240,padding:'24px 8px 0',borderBottom:'1px solid #EADFCB'}}>
                  {hv.map(([hour,val]) => (
                    <div key={hour} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',gap:6,height:'100%'}}>
                      <span style={{fontSize:12,fontWeight:600}}>{val} min</span>
                      <div style={{width:'100%',maxWidth:56,height:Math.round((val/18)*100)+'%',borderRadius:'10px 10px 4px 4px',background:val>=12?'#B85A1C':val>=7?'#CFAE6B':'#667A45'}} />
                    </div>
                  ))}
                </div>
                <div style={{display:'flex',gap:18,padding:'8px 8px 0'}}>
                  {hv.map(([hour]) => <span key={hour} style={{flex:1,textAlign:'center',fontSize:12,color:'#7A6455'}}>{hour}</span>)}
                </div>
                <p style={{margin:'18px 0 0',fontSize:14,color:'#6A5244'}}>Longest waits come between 8 and 10 PM. Fast cleaning at that hour shortens the queue most.</p>
              </>
            )}
          </section>
        </div>
      </main>

      {/* Add party drawer */}
      {drawerOpen && (
        <div style={{position:'fixed',inset:0,zIndex:40,background:'rgba(32,22,17,0.35)',display:'flex',justifyContent:'flex-end'}}>
          <section role="dialog" aria-modal aria-label="Add a party" className="drawer" style={{width:'100%',maxWidth:400,height:'100%',background:'#FFFDF9',boxShadow:'-20px 0 50px rgba(32,22,17,0.25)',padding:28,boxSizing:'border-box',display:'flex',flexDirection:'column',gap:16}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:24,fontWeight:600}}>Add a party</h2>
              <button onClick={() => setDrawerOpen(false)} aria-label="Close" style={{width:40,height:40,borderRadius:'50%',border:'1px solid #EADFCB',background:'#FFFDF9',color:'#3B2A22',display:'flex',alignItems:'center',justifyContent:'center'}}>
                <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
              </button>
            </div>
            <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>Name
              <input type="text" value={name} onChange={e=>setNameV(e.target.value)} placeholder="Guest name" style={{minHeight:46,padding:'0 14px',border:'1px solid #DCCDB5',borderRadius:12,fontSize:15,fontFamily:'inherit',background:'#FFFFFF'}} />
            </label>
            <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>Phone (for SMS)
              <input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98xxxxxxxx" style={{minHeight:46,padding:'0 14px',border:'1px solid #DCCDB5',borderRadius:12,fontSize:15,fontFamily:'inherit',background:'#FFFFFF'}} />
            </label>
            <div style={{fontSize:13,fontWeight:600}}>Party size</div>
            <div role="group" aria-label="Party size" style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:-8}}>
              {[1,2,3,4,5,6].map(n => (
                <button key={n} onClick={() => setSize(n)} aria-pressed={n===size}
                  style={{width:46,height:46,borderRadius:'50%',border:`1px solid ${n===size?'#3B2A22':'#DCCDB5'}`,background:n===size?'#3B2A22':'#FFFDF9',color:n===size?'#FFFFFF':'#3B2A22',fontSize:15,fontWeight:600}}>{n}</button>
              ))}
            </div>
            <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>Assign table
              <select
                value={assignedTable}
                onChange={(e) => setAssignedTable(e.target.value)}
                style={{minHeight:46,padding:'0 12px',border:'1px solid #DCCDB5',borderRadius:12,fontSize:14,fontFamily:'inherit',background:'#FFFFFF'}}
              >
                <option value="">Unassigned</option>
                {liveTables.map((t) => (
                  <option key={t.label} value={t.label}>
                    {t.label} ({t.seats} seats · {t.baseState === 'available' ? 'Empty' : t.baseState})
                  </option>
                ))}
              </select>
            </label>
            <div style={{padding:'14px 16px',borderRadius:14,background:'#F8EED9',fontSize:14}}>
              Estimated wait: <strong>{EST(size,active.length)}</strong>
            </div>
            <div style={{flexGrow:1}} />
            <button onClick={() => {
              const added = addWaitlistParty({ name, size, table: assignedTable });
              setNameV(''); setPhone(''); setSize(2); setAssignedTable(''); setDrawerOpen(false); setView('waiting');
              toast(
                `${added.name} added to waitlist`,
                added.table ? `Assigned ${added.table} · party of ${added.size}` : `Party of ${added.size} · est. wait ${EST(added.size, active.length)}`,
                '#CFAE6B'
              );
            }} style={{minHeight:50,border:'none',borderRadius:14,background:'#3B2A22',color:'#FFFFFF',fontSize:15,fontWeight:700}}>Add to waitlist</button>
            <p style={{margin:0,fontSize:12,color:'#7A6455',textAlign:'center'}}>Phone numbers are deleted 24 hours after the visit.</p>
          </section>
        </div>
      )}

      {/* Toasts */}
      <div aria-live="polite" style={{position:'fixed',right:24,bottom:24,zIndex:60,display:'flex',flexDirection:'column',gap:10,width:340,maxWidth:'calc(100% - 48px)'}}>
        {toasts.map(t => (
          <div key={t.id} className="toast" style={{display:'flex',alignItems:'flex-start',gap:12,padding:'14px 16px',borderRadius:16,background:'#3B2A22',color:'#FFFFFF',boxShadow:'0 16px 40px rgba(32,22,17,0.28)'}}>
            <span style={{width:30,height:30,borderRadius:'50%',background:t.color,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              <svg aria-hidden width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7"/></svg>
            </span>
            <div style={{flexGrow:1}}>
              <div style={{fontSize:14,fontWeight:600}}>{t.title}</div>
              <div style={{fontSize:12,color:'#E2D3BE',marginTop:2}}>{t.sub}</div>
            </div>
            <button onClick={() => setToasts(ts=>ts.filter(x=>x.id!==t.id))} aria-label="Dismiss" style={{width:28,height:28,borderRadius:'50%',border:'none',background:'transparent',color:'#E2D3BE',display:'flex',alignItems:'center',justifyContent:'center'}}>
              <svg aria-hidden width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}