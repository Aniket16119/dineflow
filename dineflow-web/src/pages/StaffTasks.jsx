import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function StaffTasks() {
  const [available, setAvailable] = useState(true);
  const [tasks, setTasks] = useState([
    { id:1, type:'Clean', title:'Clean table T5', sub:'Guests left 11 min ago · flagged after 5 min', age:'6 min ago', done:false },
    { id:2, type:'Greet', title:'Greet table T10', sub:'2 guests seated · not greeted for 3 min', age:'just now', done:false },
  ]);
  const [finished, setFinished] = useState([
    { title:'Cleaned T2', when:'8:05 PM' },
    { title:'Greeted T7', when:'8:21 PM' },
  ]);

  const markDone = (id) => {
    const task = tasks.find(t=>t.id===id);
    setTasks(ts => ts.map(t => t.id===id?{...t,done:true}:t));
    setFinished(fs => [{title:task.title.replace('Clean table','Cleaned').replace('Greet table','Greeted'),when:'8:43 PM'},...fs]);
  };

  const open = tasks.filter(t => !t.done);

  return (
    <div style={{width:390,height:844,boxSizing:'border-box',background:'#F6F0E7',display:'flex',flexDirection:'column',fontFamily:'Inter,system-ui,sans-serif',overflow:'hidden',margin:'0 auto'}}>
      <header style={{background:'rgba(59,42,34,0.82)',backdropFilter:'blur(18px) saturate(160%)',WebkitBackdropFilter:'blur(18px) saturate(160%)',borderBottom:'1px solid rgba(230,207,161,0.28)',boxShadow:'inset 0 1px 0 rgba(255,255,255,0.22), 0 6px 24px rgba(40,28,22,0.20)',color:'#FFFFFF',padding:'28px 20px 20px',display:'flex',flexDirection:'column',gap:14}}>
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
          style={{minHeight:44,borderRadius:10,border:'none',background:available?'#667A45':'#7A6455',color:'#FFFFFF',fontSize:14,fontWeight:700}}>
          {available?'Available for tasks':'Busy, pause new tasks'}
        </button>
      </header>

      <main style={{flexGrow:1,padding:'18px 16px',display:'flex',flexDirection:'column',gap:12,overflowY:'auto'}}>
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
      </main>
    </div>
  );
}
