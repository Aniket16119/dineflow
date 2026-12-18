import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveCamera } from '../context/useLiveCamera';

export default function StaffTasks() {
  const {
    floorTables,
    setTableHolder,
    waitlistParties,
    assignWaitlistTable,
    seatWaitlistParty,
    overrides,
    setTableOverride,
    aiResults,
  } = useLiveCamera();

  const [tab, setTab] = useState('tasks');
  const [available, setAvailable] = useState(true);
  const [draftNames, setDraftNames] = useState({});
  const [statusMsg, setStatusMsg] = useState('');
  const [tasks, setTasks] = useState([
    { id: 1, table: 'T5', type: 'Clean', title: 'Clean table T5', sub: 'Guests left 11 min ago · flagged after 5 min', age: '6 min ago', done: false },
    { id: 2, table: 'T10', type: 'Greet', title: 'Greet table T10', sub: '2 guests seated · not greeted for 3 min', age: 'just now', done: false },
  ]);
  const [finished, setFinished] = useState([
    { title: 'Cleaned T2', when: '8:05 PM' },
    { title: 'Greeted T7', when: '8:21 PM' },
  ]);

  const activeWaitlist = waitlistParties.filter((p) => p.status !== 'seated');

  const liveTables = floorTables.map((t) => {
    const manual = overrides[t.label];
    const aiCount = aiResults[t.label];
    let baseState = manual || t.state;
    if (!manual && typeof aiCount === 'number') {
      baseState = aiCount === 0 ? 'available' : aiCount >= t.seats ? 'eating' : 'seated';
    }
    const bookedParty = activeWaitlist.find((p) => p.table === t.label) || null;
    const isBooked = baseState === 'available' && Boolean(bookedParty);
    return { ...t, baseState, bookedParty, isBooked };
  });

  const markDone = (id) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, done: true } : t)));
    if (task.type === 'Clean' && task.table) {
      setTableOverride(task.table, 'available');
    }
    setFinished((fs) => [
      { title: task.title.replace('Clean table', 'Cleaned').replace('Greet table', 'Greeted'), when: 'just now' },
      ...fs,
    ]);
  };

  const open = tasks.filter((t) => !t.done);

  return (
    <div style={{width:390,height:844,boxSizing:'border-box',background:'#F6F0E7',display:'flex',flexDirection:'column',fontFamily:'Inter,system-ui,sans-serif',overflow:'hidden',margin:'0 auto'}}>
      <header style={{background:'rgba(59,42,34,0.88)',backdropFilter:'blur(18px) saturate(160%)',WebkitBackdropFilter:'blur(18px) saturate(160%)',borderBottom:'1px solid rgba(230,207,161,0.28)',boxShadow:'inset 0 1px 0 rgba(255,255,255,0.22), 0 6px 24px rgba(40,28,22,0.20)',color:'#FFFFFF',padding:'24px 20px 16px',display:'flex',flexDirection:'column',gap:12}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <span style={{width:10,height:10,borderRadius:'50%',background:'#E6CFA1',display:'inline-block'}} />
            <span style={{fontSize:17,fontWeight:700}}>DineFlow</span>
          </div>
          <Link to="/main" style={{fontSize:13,color:'#EBDDC8',textDecoration:'none'}}>Manager view</Link>
        </div>
        <div>
          <div style={{fontSize:22,fontWeight:700}}>Hi, Server 2</div>
          <div style={{fontSize:13,color:'#EBDDC8',marginTop:2}}>Main Hall · on shift</div>
        </div>
        <button onClick={() => setAvailable(a=>!a)} aria-pressed={available}
          style={{minHeight:40,borderRadius:10,border:'none',background:available?'#667A45':'#7A6455',color:'#FFFFFF',fontSize:13,fontWeight:700}}>
          {available?'Available for tasks':'Busy, pause new tasks'}
        </button>
        <div role="tablist" style={{display:'flex',gap:4,padding:4,borderRadius:999,border:'1px solid rgba(230,207,161,0.3)'}}>
          {[
            ['tasks', `Tasks (${open.length})`],
            ['waitlist', `Waitlist (${activeWaitlist.length})`],
            ['tables', 'Guests'],
          ].map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => { setTab(id); setStatusMsg(''); }}
              style={{
                flex:1,minHeight:34,borderRadius:999,border:'none',
                background:tab===id?'rgba(230,207,161,0.24)':'transparent',
                color:tab===id?'#FFFFFF':'#E2D3BE',fontSize:12,fontWeight:600
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main style={{flexGrow:1,padding:'16px',display:'flex',flexDirection:'column',gap:12,overflowY:'auto'}}>
        {tab === 'tasks' && (
          <>
            <h1 style={{margin:0,fontSize:15,fontWeight:700}}>My tasks ({open.length})</h1>
            {open.map(t => (
              <article key={t.id} style={{background:'#FFFDF9',borderRadius:16,border:'1px solid #EADFCB',boxShadow:'0 1px 2px rgba(59,42,34,0.04), 0 10px 30px rgba(59,42,34,0.06)',padding:16,display:'flex',flexDirection:'column',gap:10}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{display:'inline-block',padding:'3px 10px',borderRadius:999,fontSize:12,fontWeight:700,background:t.type==='Clean'?'#F7E4D6':'#F3E4C2',color:'#3B2A22'}}>{t.type}</span>
                  <span style={{fontSize:12,color:'#7A6455'}}>{t.age}</span>
                </div>
                <div style={{fontSize:20,fontWeight:700}}>{t.title}</div>
                <div style={{fontSize:13,color:'#7A6455'}}>{t.sub}</div>
                <button onClick={() => markDone(t.id)} style={{minHeight:48,border:'none',borderRadius:10,background:'#3B2A22',color:'#FFFFFF',fontSize:15,fontWeight:700}}>Mark done</button>
              </article>
            ))}
            {open.length === 0 && (
              <div style={{background:'#FFFDF9',borderRadius:16,border:'1px solid #EADFCB',boxShadow:'0 1px 2px rgba(59,42,34,0.04), 0 10px 30px rgba(59,42,34,0.06)',padding:20,textAlign:'center',fontSize:14,color:'#7A6455'}}>All caught up. New tasks appear here.</div>
            )}
            <h2 style={{margin:'8px 0 0',fontSize:13,fontWeight:700,color:'#7A6455'}}>Done today ({finished.length})</h2>
            {finished.map((f,i) => (
              <div key={i} style={{display:'flex',justifyContent:'space-between',fontSize:13,padding:'10px 12px',background:'#FFFFFF',borderRadius:10,border:'1px solid #EADFCB'}}>
                <span>{f.title}</span><span style={{color:'#7A6455'}}>{f.when}</span>
              </div>
            ))}
          </>
        )}

        {tab === 'waitlist' && (
          <>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline'}}>
              <h1 style={{margin:0,fontSize:15,fontWeight:700}}>Waitlist table bookings</h1>
              <span style={{fontSize:11,color:'#7A6455'}}>Syncs live with Floor map</span>
            </div>
            {statusMsg && (
              <div role="status" style={{fontSize:12,fontWeight:600,color:'#2E6B7E',background:'#E4EFF2',padding:'8px 12px',borderRadius:10}}>
                {statusMsg}
              </div>
            )}
            {activeWaitlist.map((p) => {
              const assigned = p.table ? liveTables.find((t) => t.label === p.table) : null;
              const bookedNow = Boolean(assigned?.isBooked && assigned.bookedParty?.id === p.id);
              return (
                <div key={p.id} style={{background:'#FFFDF9',borderRadius:14,border:'1px solid #EADFCB',padding:12,display:'flex',flexDirection:'column',gap:8}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                    <span style={{fontSize:14,fontWeight:700}}>
                      {p.name} <span style={{fontWeight:400,color:'#7A6455',fontSize:12}}>· party of {p.size}</span>
                    </span>
                    <span style={{fontSize:11,fontWeight:600,color:bookedNow ? '#2E6B7E' : '#8A6A35'}}>
                      {bookedNow ? `${p.table} Booked` : p.table ? `Waiting (${p.table})` : 'Unassigned'}
                    </span>
                  </div>
                  <div style={{display:'flex',gap:6}}>
                    <select
                      value={p.table || ''}
                      onChange={(e) => {
                        const nextTbl = e.target.value;
                        assignWaitlistTable(p.id, nextTbl);
                        setStatusMsg(nextTbl ? `${p.name} assigned to ${nextTbl}` : `${p.name} unassigned`);
                      }}
                      style={{flex:1,minHeight:36,padding:'0 8px',border:'1px solid #DCCDB5',borderRadius:8,fontSize:13,fontFamily:'inherit',background:'#FFFFFF'}}
                    >
                      <option value="">Unassigned</option>
                      {liveTables.map((t) => (
                        <option key={t.label} value={t.label}>
                          {t.label} ({t.seats}p · {t.baseState === 'available' ? 'Empty' : t.baseState})
                        </option>
                      ))}
                    </select>
                    {p.table && (
                      <button
                        onClick={() => {
                          seatWaitlistParty(p.id, p.table);
                          setStatusMsg(`${p.name} seated at ${p.table}`);
                        }}
                        style={{minHeight:36,padding:'0 12px',border:'none',borderRadius:8,background:'#3B2A22',color:'#FFFFFF',fontSize:12,fontWeight:700}}
                      >
                        Seat
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {activeWaitlist.length === 0 && (
              <div style={{background:'#FFFDF9',borderRadius:14,border:'1px solid #EADFCB',padding:16,textAlign:'center',fontSize:13,color:'#7A6455'}}>
                No parties waiting right now.
              </div>
            )}
          </>
        )}

        {tab === 'tables' && (
          <>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline'}}>
              <h1 style={{margin:0,fontSize:15,fontWeight:700}}>Assign table guests</h1>
              <span style={{fontSize:11,color:'#7A6455'}}>Syncs live with Floor map</span>
            </div>
            {statusMsg && (
              <div role="status" style={{fontSize:12,fontWeight:600,color:'#667A45',background:'#EEF1E4',padding:'8px 12px',borderRadius:10}}>
                {statusMsg}
              </div>
            )}
            {liveTables.map((t) => {
              const displayVal = t.isBooked ? t.bookedParty.name : t.holder;
              const val = draftNames[t.label] !== undefined ? draftNames[t.label] : displayVal;
              return (
                <div key={t.label} style={{background:'#FFFDF9',borderRadius:14,border:'1px solid #EADFCB',padding:12,display:'flex',flexDirection:'column',gap:8}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                    <span style={{fontSize:14,fontWeight:700}}>Table {t.label} <span style={{fontWeight:400,color:'#7A6455',fontSize:12}}>· {t.seats} seats</span></span>
                    <span style={{fontSize:11,fontWeight:600,color:t.isBooked ? '#2E6B7E' : t.holder ? '#667A45' : '#7A6455'}}>
                      {t.isBooked ? `Booked: ${t.bookedParty.name}` : t.holder || 'No name assigned'}
                    </span>
                  </div>
                  <div style={{display:'flex',gap:6}}>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => setDraftNames((d) => ({ ...d, [t.label]: e.target.value }))}
                      placeholder="Guest or group name"
                      style={{flex:1,minHeight:36,padding:'0 10px',border:'1px solid #DCCDB5',borderRadius:8,fontSize:13,fontFamily:'inherit',background:'#FFFFFF'}}
                    />
                    <button
                      onClick={() => {
                        setTableHolder(t.label, val);
                        setDraftNames((d) => {
                          const next = { ...d };
                          delete next[t.label];
                          return next;
                        });
                        setStatusMsg(val.trim() ? `${t.label} assigned to ${val.trim()}` : `${t.label} holder cleared`);
                      }}
                      style={{minHeight:36,padding:'0 12px',border:'none',borderRadius:8,background:'#3B2A22',color:'#FFFFFF',fontSize:12,fontWeight:700}}
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}