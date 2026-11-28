import { useState } from 'react';
import { Link } from 'react-router-dom';

const STATES = {
  available:{ fill:'#667A45',text:'#FFFFFF',label:'Available',name:'Free' },
  seated:   { fill:'#CFAE6B',text:'#3B2A22',label:'Seated, waiting to be greeted',name:'Seated' },
  eating:   { fill:'#6F5444',text:'#FFFFFF',label:'Eating',name:'Eating' },
  left:     { fill:'#B3A89C',text:'#3B2A22',label:'Guests left, timer running',name:'Left' },
  clean:    { fill:'#B85A1C',text:'#FFFFFF',label:'Needs cleaning',name:'Clean' },
};
const RAW = [
  ['T1','available',2,14,18,0,'18 min'],['T2','eating',2,30,18,2,'34 min'],['T3','seated',4,47,19,3,'1 min 20 s'],['T4','eating',4,66,19,4,'48 min'],
  ['T5','clean',4,15,47,0,'6 min 12 s'],['T6','available',2,31,47,0,'9 min'],['T7','eating',4,48,47,3,'12 min'],['T8','left',4,66,47,0,'2 min 30 s'],
  ['T9','eating',2,14,77,2,'25 min'],['T10','seated',4,31,77,2,'3 min 5 s'],['T11','available',6,55,78,0,'30 min'],['T12','eating',6,77,90,4,'40 min'],
];
const sz=(n)=>n<=2?['40px','40px','50%']:n<=4?['50px','50px','13px']:['74px','42px','14px'];

const WVIEWS=[
  ['waiting','Waiting','#CFAE6B','#F8EED9','#E8D3A6'],
  ['free','Free tables','#667A45','#EEF1E4','#D3DBBF'],
  ['cleaning','Cleaning','#B85A1C','#F7E4D6','#E8C1A3'],
  ['avg','Avg. wait','#6F5444','#F0E8E2','#DCCBBE'],
];

const ZONES_RAW=[['T5',6,52,30,22],['T6',40,54,22,18],['T9',8,16,26,20],['T10',46,14,30,22],['T7',62,78,30,16]];
const PEOPLE_RAW=[[12,12,7,16,'g'],[20,14,7,15,'g'],[52,10,7,16,'g'],[60,12,7,15,'g'],[80,40,7,18,'s'],[66,74,7,14,'g'],[74,76,7,14,'g']];
const CAM_LIST=[{name:'Camera 1 · Main Hall',zones:6},{name:'Camera 2 · Window side',zones:4},{name:'Camera 3 · Entrance',zones:2}];

export default function MobileManager() {
  const [tab,setTab]=useState('floor');
  const [selected,setSelected]=useState('T5');
  const [overrides,setOverrides]=useState({});
  const [sheetOpen,setSheetOpen]=useState(false);
  const [camOpen,setCamOpen]=useState(false);
  const [addOpen,setAddOpen]=useState(false);
  const [wview,setWview]=useState('waiting');
  const [name,setName]=useState('');
  const [phone,setPhone]=useState('');
  const [size,setSize]=useState(2);
  const [toasts,setToasts]=useState([]);
  const [free,setFree]=useState([{label:'T1',seats:2},{label:'T6',seats:2},{label:'T11',seats:6}]);
  const [parties,setParties]=useState([
    {name:'Sharma',size:4,waited:14,status:'held',table:'T5'},
    {name:'Ahmed',size:2,waited:11,status:'waiting'},
    {name:'Reddy',size:6,waited:9,status:'waiting'},
    {name:'Joseph',size:3,waited:6,status:'waiting'},
    {name:'Nair',size:2,waited:3,status:'waiting'},
  ]);

  const toast=(title,sub,color)=>{
    const id=Date.now()+Math.random();
    setToasts(ts=>[...ts,{id,title,sub,color}]);
    setTimeout(()=>setToasts(ts=>ts.filter(x=>x.id!==id)),3500);
  };

  const tables=RAW.map(r=>{
    const m=overrides[r[0]];const k=m||r[1];const st=STATES[k];const z=sz(r[2]);
    return{label:r[0],state:k,stateLabel:m?st.label+' (set by manager)':st.label,seats:r[2],x:r[3]+'%',y:r[4]+'%',
      guests:m==='available'?0:r[5],since:m?'just now':r[6],fill:st.fill,text:st.text,w:z[0],h:z[1],r:z[2],
      pick:()=>{setSelected(r[0]);setSheetOpen(true);}};
  });
  const sel=tables.find(t=>t.label===selected)||tables[0];
  const setT=(k)=>setOverrides(ov=>({...ov,[sel.label]:k}));
  const inUse=tables.filter(t=>t.state!=='available').length;
  const t5Clean=overrides['T5']==='available';

  const alerts=[];
  tables.forEach(t=>{
    if(t.state==='clean')alerts.push({table:t.label,title:'Clear and reset',time:t.since==='just now'?'now':'6:12',timeColor:'#B85A1C',pct:t.since==='just now'?'10%':'100%',bar:'#B85A1C'});
  });
  tables.forEach(t=>{
    if(t.state==='seated'&&t.label==='T10')alerts.push({table:'T10',title:'Greet the guests',time:'3:05',timeColor:'#8A6A35',pct:'100%',bar:'#CFAE6B'});
    if(t.state==='left')alerts.push({table:t.label,title:'Guests stepped away',time:t.since==='just now'?'0:00':'2:30',timeColor:'#7A6455',pct:t.since==='just now'?'4%':'50%',bar:'#B3A89C'});
  });

  const active=parties.filter(p=>p.status!=='seated');
  const setP=(i,patch)=>{const l=parties.slice();l[i]={...l[i],...patch};setParties(l);};

  const wcounts={waiting:active.length,free:free.length,cleaning:t5Clean?0:1,avg:'12m'};

  let wrows=[];
  if(wview==='waiting'){
    wrows=parties.map((p,i)=>{
      if(p.status==='seated')return null;
      const ready=p.status==='ready'||(p.status==='held'&&t5Clean),notified=p.status==='notified';
      return{badge:p.size,radius:'50%',badgeBg:i===0?'#3B2A22':'#FFFDF9',badgeText:i===0?'#FFFFFF':'#3B2A22',badgeBorder:i===0?'#3B2A22':'#E6CFA1',
        title:p.name,sub:notified?'SMS sent · '+p.table+' ready':ready?p.table+' is ready':p.status==='held'?'T5 held, being cleaned':'Waiting '+p.waited+' min',
        subColor:ready?'#667A45':p.status==='held'?'#B85A1C':'#7A6455',hasAct:ready||notified,
        actLabel:notified?'Seat':'Notify',
        act:()=>{if(notified){setP(i,{status:'seated'});toast(p.name+' seated at '+p.table,'Removed from the queue','#667A45');}else{setP(i,{status:'notified'});toast('SMS sent to '+p.name,'Table '+p.table+' is ready','#8A6A35');}}};
    }).filter(Boolean);
  }else if(wview==='free'){
    wrows=free.map(t=>{
      const idx=parties.findIndex(p=>p.status==='waiting'&&p.size<=t.seats);const m=idx>=0?parties[idx]:null;
      return{badge:t.label,radius:'12px',badgeBg:'#667A45',badgeText:'#FFFFFF',badgeBorder:'#667A45',title:t.seats+' seats',sub:m?'Best match: '+m.name+' ('+m.size+')':'No party fits',subColor:'#7A6455',
        hasAct:!!m,actLabel:'Seat '+(m?m.name:''),
        act:()=>{if(!m)return;setP(idx,{status:'seated',table:t.label});setFree(fs=>fs.filter(x=>x.label!==t.label));toast(m.name+' seated at '+t.label,'Party of '+m.size,'#667A45');}};
    });
  }else if(wview==='cleaning'){
    wrows=t5Clean?[]:[{badge:'T5',radius:'12px',badgeBg:'#B85A1C',badgeText:'#FFFFFF',badgeBorder:'#B85A1C',title:'Needs cleaning · 6 min',sub:'Held for Sharma (4)',subColor:'#7A6455',hasAct:true,actLabel:'Cleaned',
      act:()=>{setOverrides(ov=>({...ov,T5:'available'}));toast('T5 is clean','Sharma can be seated now','#667A45');}}];
  }else{
    wrows=[['6 PM',4],['7 PM',7],['8 PM',12],['9 PM',16],['10 PM',11]].map(b=>({badge:b[1],radius:'12px',badgeBg:b[1]>=12?'#B85A1C':b[1]>=7?'#CFAE6B':'#667A45',badgeText:b[1]>=7&&b[1]<12?'#3B2A22':'#FFFFFF',badgeBorder:'transparent',title:b[0],sub:b[1]+' min average wait',subColor:'#7A6455',hasAct:false,actLabel:'',act:()=>{}}));
  }

  const zones=ZONES_RAW.map(z=>{const t=tables.find(x=>x.label===z[0]);return{label:z[0],x:z[1]+'%',y:z[2]+'%',w:z[3]+'%',h:z[4]+'%',fill:t.fill,text:t.text,border:z[0]===sel.label?'3px solid #E6CFA1':'2px dashed rgba(226,211,190,0.7)'};});
  const people=PEOPLE_RAW.map(p=>({x:p[0]+'%',y:p[1]+'%',w:p[2]+'%',h:p[3]+'%',color:p[4]==='s'?'#9FC1D4':'#E6CFA1'}));

  return (
    <div style={{position:'relative',width:390,height:844,overflow:'hidden',background:'#F6F0E7',fontFamily:'Inter,system-ui,sans-serif',margin:'0 auto'}}>
      {/* Header */}
      <header style={{position:'absolute',top:0,left:0,right:0,zIndex:10,background:'rgba(59,42,34,0.86)',backdropFilter:'blur(18px) saturate(160%)',WebkitBackdropFilter:'blur(18px) saturate(160%)',borderBottom:'1px solid rgba(230,207,161,0.28)',padding:'14px 16px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <span style={{display:'inline-flex',alignItems:'center',gap:8,padding:'7px 14px',border:'1px solid rgba(230,207,161,0.35)',borderRadius:999,color:'#FFFFFF',fontSize:15,fontWeight:600}}>
          <span style={{width:8,height:8,borderRadius:'50%',background:'#E6CFA1',display:'inline-block'}} />DineFlow
        </span>
        <div style={{display:'flex',gap:8}}>
          <button onClick={()=>setCamOpen(true)} aria-label="Live cameras" style={{width:44,height:44,borderRadius:'50%',border:'1px solid rgba(230,207,161,0.35)',background:'transparent',color:'#FFFFFF',display:'flex',alignItems:'center',justifyContent:'center'}}>
            <svg aria-hidden width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 10l5-3v10l-5-3"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>
          </button>
          <Link to="/staff" aria-label="Staff app" style={{width:44,height:44,borderRadius:'50%',border:'1px solid rgba(230,207,161,0.35)',color:'#FFFFFF',display:'flex',alignItems:'center',justifyContent:'center'}}>
            <svg aria-hidden width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>
          </Link>
        </div>
      </header>

      {/* Scrollable content */}
      <div style={{position:'absolute',top:73,left:0,right:0,bottom:0,overflowY:'auto',padding:'20px 16px 120px',boxSizing:'border-box'}}>
        {/* Floor tab */}
        {tab==='floor' && (<>
          <div style={{fontSize:11,fontWeight:600,letterSpacing:'0.12em',color:'#8A6A35'}}>FRIDAY DINNER · 8:42 PM</div>
          <h1 style={{margin:'6px 0 0',fontFamily:'Fraunces,Georgia,serif',fontSize:28,fontWeight:400,lineHeight:1.15}}>The floor is <span style={{fontWeight:600}}>{Math.round((inUse/tables.length)*100)}% full</span></h1>
          <div style={{display:'flex',gap:8,marginTop:14,overflowX:'auto',paddingBottom:4}}>
            {[['Greeting','1m 40s'],['Turnover','52 min'],['Cleaning','3m 10s'],['Waitlist',active.length+' parties']].map(([label,value])=>(
              <div key={label} style={{flexShrink:0,padding:'10px 14px',borderRadius:14,background:'#FFFDF9',border:'1px solid #EADFCB'}}>
                <div style={{fontSize:11,color:'#7A6455'}}>{label}</div>
                <div style={{fontFamily:'Fraunces,Georgia,serif',fontSize:18,fontWeight:600,marginTop:2}}>{value}</div>
              </div>
            ))}
          </div>
          <section aria-label="Floor plan" style={{marginTop:16,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:14,boxShadow:'0 10px 30px rgba(59,42,34,0.06)'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:10}}>
              <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:18,fontWeight:600}}>Main Hall</h2>
              <span style={{fontSize:11,color:'#7A6455'}}>Tap a table</span>
            </div>
            <div style={{position:'relative',width:'100%',aspectRatio:'1/1',background:'#F8F2E8',border:'1px solid #EADFCB',borderRadius:14,overflow:'hidden'}}>
              <div aria-hidden style={{position:'absolute',left:'6%',right:'22%',top:0,height:5,background:'#E6CFA1'}} />
              <div aria-hidden style={{position:'absolute',right:'4%',top:'10%',width:'11%',height:'64%',background:'#EADFCB',borderRadius:10,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,letterSpacing:'0.12em',color:'#7A6455'}}>BAR</div>
              <div aria-hidden style={{position:'absolute',left:'40%',bottom:0,width:'16%',height:4,background:'#B3A89C'}} />
              {tables.map(t=>(
                <button key={t.label} onClick={t.pick} aria-label={`Table ${t.label}, ${t.stateLabel}`}
                  style={{position:'absolute',left:t.x,top:t.y,transform:'translate(-50%,-50%)',width:t.w,height:t.h,borderRadius:t.r,background:t.fill,color:t.text,border:'none',boxShadow:'0 2px 4px rgba(59,42,34,0.12), 0 6px 14px rgba(59,42,34,0.10)',padding:0,fontSize:12,fontWeight:700}}>{t.label}</button>
              ))}
            </div>
            <div style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:10,fontSize:11,color:'#6A5244'}}>
              {[['#667A45','Free'],['#CFAE6B','Seated'],['#6F5444','Eating'],['#B3A89C','Left'],['#B85A1C','Clean']].map(([c,l])=>(
                <span key={l} style={{display:'inline-flex',alignItems:'center',gap:5}}><span style={{width:8,height:8,borderRadius:'50%',background:c,display:'inline-block'}} />{l}</span>
              ))}
            </div>
          </section>
          <section aria-label="Up next" style={{marginTop:16,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:16}}>
            <div style={{fontSize:11,fontWeight:600,letterSpacing:'0.14em',color:'#8A6A35'}}>UP NEXT</div>
            {alerts.length===0?<div style={{paddingTop:12,fontSize:14,color:'#7A6455'}}>All tables are on track.</div>
              :alerts.map((a,i)=>(
                <div key={i} style={{padding:'12px 0 2px'}}>
                  <div style={{display:'flex',alignItems:'baseline',gap:10}}>
                    <span style={{width:34,flexShrink:0,fontFamily:'Fraunces,Georgia,serif',fontSize:17,fontWeight:600}}>{a.table}</span>
                    <span style={{flexGrow:1,fontSize:14,fontWeight:500}}>{a.title}</span>
                    <span style={{fontSize:12,fontWeight:600,color:a.timeColor}}>{a.time}</span>
                  </div>
                  <div style={{margin:'7px 0 0 44px',height:4,borderRadius:999,background:'#F0E7D8',overflow:'hidden'}}><div style={{width:a.pct,height:'100%',borderRadius:999,background:a.bar}} /></div>
                </div>
              ))
            }
          </section>
        </>)}

        {/* Waitlist tab */}
        {tab==='wait' && (<>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end'}}>
            <div>
              <div style={{fontSize:11,fontWeight:600,letterSpacing:'0.12em',color:'#8A6A35'}}>HOST DESK</div>
              <h1 style={{margin:'6px 0 0',fontFamily:'Fraunces,Georgia,serif',fontSize:28,fontWeight:400}}>Waitlist</h1>
            </div>
            <button onClick={()=>setAddOpen(true)} style={{minHeight:44,padding:'0 16px',border:'none',borderRadius:999,background:'#3B2A22',color:'#FFFFFF',fontSize:14,fontWeight:600}}>+ Add party</button>
          </div>
          <div role="tablist" aria-label="Waitlist views" style={{display:'flex',gap:10,margin:'16px -16px 0',padding:'0 16px 6px',overflowX:'auto'}}>
            {WVIEWS.map(v=>{const on=wview===v[0];return(
              <button key={v[0]} role="tab" aria-selected={on} onClick={()=>setWview(v[0])}
                style={{flexShrink:0,width:132,textAlign:'left',padding:'12px 14px',borderRadius:16,background:v[3],border:on?`2px solid ${v[2]}`:`1px solid ${v[4]}`,boxShadow:on?'0 10px 24px rgba(59,42,34,0.12)':'none',color:'#3B2A22'}}>
                <div style={{display:'flex',alignItems:'center',gap:6,fontSize:11,color:'#5E4A3F'}}><span style={{width:7,height:7,borderRadius:'50%',background:v[2],display:'inline-block'}} />{v[1]}</div>
                <div style={{fontFamily:'Fraunces,Georgia,serif',fontSize:24,fontWeight:600,marginTop:4}}>{wcounts[v[0]]}</div>
              </button>
            );})}
          </div>
          <section style={{marginTop:14,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:'6px 16px 12px'}}>
            {wrows.map((r,i)=>(
              <div key={i} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderBottom:'1px solid #F0E7D8'}}>
                <span style={{width:38,height:38,borderRadius:r.radius,background:r.badgeBg,color:r.badgeText,border:`1px solid ${r.badgeBorder}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,flexShrink:0}}>{r.badge}</span>
                <div style={{flexGrow:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:600}}>{r.title}</div>
                  <div style={{fontSize:12,color:r.subColor,marginTop:2}}>{r.sub}</div>
                </div>
                {r.hasAct&&<button onClick={r.act} style={{minHeight:38,padding:'0 12px',borderRadius:999,border:'none',background:'#3B2A22',color:'#FFFFFF',fontSize:12,fontWeight:600}}>{r.actLabel}</button>}
              </div>
            ))}
            {wrows.length===0&&<div style={{padding:'14px 0',fontSize:14,color:'#7A6455'}}>{wview==='cleaning'?'No tables are waiting to be cleaned.':'Nothing here right now.'}</div>}
          </section>
        </>)}

        {/* Setup tab */}
        {tab==='setup' && (<>
          <div style={{fontSize:11,fontWeight:600,letterSpacing:'0.12em',color:'#8A6A35'}}>ADMIN</div>
          <h1 style={{margin:'6px 0 0',fontFamily:'Fraunces,Georgia,serif',fontSize:28,fontWeight:400}}>Table setup</h1>
          <section style={{marginTop:16,background:'#FFFDF9',border:'1px solid #EADFCB',borderRadius:20,padding:'4px 16px'}}>
            {CAM_LIST.map((c,i)=>(
              <div key={i} style={{display:'flex',alignItems:'center',gap:12,padding:'14px 0',borderBottom:'1px solid #F0E7D8'}}>
                <span style={{width:40,height:40,borderRadius:12,background:'#3B2A22',color:'#E6CFA1',display:'flex',alignItems:'center',justifyContent:'center'}}>
                  <svg aria-hidden width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 10l5-3v10l-5-3"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>
                </span>
                <div style={{flexGrow:1}}>
                  <div style={{fontSize:14,fontWeight:600}}>{c.name}</div>
                  <div style={{fontSize:12,color:'#7A6455',marginTop:2}}>{c.zones} table zones · online</div>
                </div>
                <span style={{width:8,height:8,borderRadius:'50%',background:'#667A45',display:'inline-block'}} />
              </div>
            ))}
          </section>
          <p style={{margin:'14px 4px 0',fontSize:13,color:'#7A6455',lineHeight:1.5}}>Drawing table zones needs a larger screen. Open Table setup on a laptop or tablet.</p>
          <Link to="/login" style={{display:'inline-block',margin:'18px 4px 0',fontSize:14,fontWeight:600,color:'#3B2A22'}}>Sign out</Link>
        </>)}
      </div>

      {/* Bottom tab bar */}
      <nav aria-label="Main menu" style={{position:'absolute',left:'50%',bottom:20,transform:'translateX(-50%)',zIndex:20,display:'flex',gap:4,padding:5,borderRadius:999,background:'rgba(59,42,34,0.88)',backdropFilter:'blur(18px)',WebkitBackdropFilter:'blur(18px)',border:'1px solid rgba(230,207,161,0.30)',boxShadow:'0 12px 30px rgba(32,22,17,0.30)'}}>
        {[['floor','Floor map'],['wait','Waitlist'],['setup','Setup']].map(([id,label])=>(
          <button key={id} onClick={()=>setTab(id)} aria-current={tab===id?'page':false}
            style={{minHeight:44,padding:'0 18px',borderRadius:999,border:'none',background:tab===id?'rgba(230,207,161,0.22)':'transparent',color:tab===id?'#FFFFFF':'#E2D3BE',fontSize:14,fontWeight:tab===id?600:400}}>{label}</button>
        ))}
      </nav>

      {/* Toasts */}
      <div aria-live="polite" style={{position:'absolute',top:84,left:16,right:16,zIndex:30,display:'flex',flexDirection:'column',gap:8}}>
        {toasts.map(t=>(
          <div key={t.id} className="sheet" style={{display:'flex',alignItems:'center',gap:10,padding:'12px 14px',borderRadius:14,background:'#3B2A22',color:'#FFFFFF',boxShadow:'0 14px 30px rgba(32,22,17,0.30)'}}>
            <span style={{width:26,height:26,borderRadius:'50%',background:t.color,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              <svg aria-hidden width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7"/></svg>
            </span>
            <div><div style={{fontSize:13,fontWeight:600}}>{t.title}</div><div style={{fontSize:11,color:'#E2D3BE',marginTop:1}}>{t.sub}</div></div>
          </div>
        ))}
      </div>

      {/* Table bottom sheet */}
      {sheetOpen && (
        <div style={{position:'absolute',inset:0,zIndex:40,background:'rgba(32,22,17,0.40)',display:'flex',flexDirection:'column',justifyContent:'flex-end'}}>
          <button onClick={()=>setSheetOpen(false)} aria-label="Close" style={{flexGrow:1,border:'none',background:'transparent'}} />
          <section role="dialog" aria-modal aria-label={`Table ${sel.label}`} className="sheet" style={{background:'#3B2A22',color:'#FFFFFF',borderRadius:'24px 24px 0 0',padding:'12px 20px 28px'}}>
            <div aria-hidden style={{width:40,height:4,borderRadius:999,background:'rgba(230,207,161,0.4)',margin:'0 auto 14px'}} />
            <div style={{display:'flex',alignItems:'center',gap:12}}>
              <span style={{width:48,height:48,borderRadius:14,background:sel.fill,color:sel.text,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700}}>{sel.label}</span>
              <div style={{flexGrow:1}}>
                <div style={{fontFamily:'Fraunces,Georgia,serif',fontSize:20,fontWeight:600}}>Table {sel.label}</div>
                <div style={{fontSize:13,color:'#E2D3BE'}}>{sel.stateLabel}</div>
              </div>
              <button onClick={()=>setCamOpen(true)} style={{minHeight:36,padding:'0 12px',borderRadius:999,border:'1px solid rgba(230,207,161,0.45)',background:'transparent',color:'#E6CFA1',fontSize:12,fontWeight:600}}>Camera</button>
            </div>
            <div style={{display:'flex',marginTop:16,paddingTop:12,borderTop:'1px solid rgba(230,207,161,0.25)',fontSize:13}}>
              <div style={{flex:1}}><div style={{fontSize:11,color:'#C2AE98'}}>Seats</div><div style={{fontWeight:600,marginTop:2}}>{sel.seats}</div></div>
              <div style={{flex:1}}><div style={{fontSize:11,color:'#C2AE98'}}>Guests</div><div style={{fontWeight:600,marginTop:2}}>{sel.guests}</div></div>
              <div style={{flex:1.4}}><div style={{fontSize:11,color:'#C2AE98'}}>In this state</div><div style={{fontWeight:600,marginTop:2}}>{sel.since}</div></div>
            </div>
            <div style={{fontSize:11,letterSpacing:'0.1em',color:'#C2AE98',marginTop:16}}>MANAGER OVERRIDE</div>
            <div role="group" style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:8}}>
              {Object.entries(STATES).map(([k,st])=>(
                <button key={k} onClick={()=>setT(k)} aria-pressed={sel.state===k}
                  style={{minHeight:36,padding:'0 11px',borderRadius:999,border:`1px solid ${sel.state===k?'#E6CFA1':'rgba(230,207,161,0.30)'}`,background:sel.state===k?'rgba(230,207,161,0.22)':'transparent',color:'#FFFFFF',fontSize:12,display:'inline-flex',alignItems:'center',gap:6}}>
                  <span style={{width:7,height:7,borderRadius:'50%',background:st.fill,display:'inline-block'}} />{st.name}
                </button>
              ))}
            </div>
            <button onClick={()=>{setT('available');toast(sel.label+' cleared','Set to Available by manager','#667A45');}} style={{marginTop:16,width:'100%',minHeight:48,border:'none',borderRadius:14,background:'#E6CFA1',color:'#3B2A22',fontSize:15,fontWeight:700}}>
              {sel.state==='available'?'Table is clear':'Clear table'}
            </button>
          </section>
        </div>
      )}

      {/* Add party sheet */}
      {addOpen && (
        <div style={{position:'absolute',inset:0,zIndex:40,background:'rgba(32,22,17,0.40)',display:'flex',flexDirection:'column',justifyContent:'flex-end'}}>
          <button onClick={()=>setAddOpen(false)} aria-label="Close" style={{flexGrow:1,border:'none',background:'transparent'}} />
          <section role="dialog" aria-modal aria-label="Add a party" className="sheet" style={{background:'#FFFDF9',borderRadius:'24px 24px 0 0',padding:'12px 20px 28px',display:'flex',flexDirection:'column',gap:14}}>
            <div aria-hidden style={{width:40,height:4,borderRadius:999,background:'#DCCDB5',margin:'0 auto'}} />
            <h2 style={{margin:0,fontFamily:'Fraunces,Georgia,serif',fontSize:22,fontWeight:600}}>Add a party</h2>
            <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>Name
              <input type="text" value={name} onChange={e=>setName(e.target.value)} placeholder="Guest name" style={{minHeight:46,padding:'0 14px',border:'1px solid #DCCDB5',borderRadius:12,fontSize:15,fontFamily:'inherit'}} />
            </label>
            <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>Phone (for SMS)
              <input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98xxxxxxxx" style={{minHeight:46,padding:'0 14px',border:'1px solid #DCCDB5',borderRadius:12,fontSize:15,fontFamily:'inherit'}} />
            </label>
            <div role="group" aria-label="Party size" style={{display:'flex',gap:8}}>
              {[1,2,3,4,5,6].map(n=>(
                <button key={n} onClick={()=>setSize(n)} aria-pressed={n===size}
                  style={{width:46,height:46,borderRadius:'50%',border:`1px solid ${n===size?'#3B2A22':'#DCCDB5'}`,background:n===size?'#3B2A22':'#FFFDF9',color:n===size?'#FFFFFF':'#3B2A22',fontSize:15,fontWeight:600}}>{n}</button>
              ))}
            </div>
            <button onClick={()=>{const nm=(name||'').trim()||'Walk-in';setParties(ps=>[...ps,{name:nm,size,waited:0,status:'waiting'}]);setAddOpen(false);setName('');setPhone('');setSize(2);setWview('waiting');toast(nm+' added','Party of '+size,'#CFAE6B');}} style={{minHeight:50,border:'none',borderRadius:14,background:'#3B2A22',color:'#FFFFFF',fontSize:15,fontWeight:700}}>Add to waitlist</button>
          </section>
        </div>
      )}

      {/* Camera view */}
      {camOpen && (
        <section role="dialog" aria-modal aria-label="Live camera" style={{position:'absolute',inset:0,zIndex:50,background:'#2A201B',color:'#FFFFFF',padding:'18px 16px',boxSizing:'border-box',display:'flex',flexDirection:'column',gap:14}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <span style={{display:'inline-flex',alignItems:'center',gap:5,padding:'3px 9px',borderRadius:999,background:'rgba(184,90,28,0.25)',color:'#F3C9A6',fontSize:10,fontWeight:700,letterSpacing:'0.08em'}}><span style={{width:6,height:6,borderRadius:'50%',background:'#E0763A',display:'inline-block'}} />LIVE</span>
              <span style={{fontFamily:'Fraunces,Georgia,serif',fontSize:18,fontWeight:600}}>Camera 1 · Main Hall</span>
            </div>
            <button onClick={()=>setCamOpen(false)} aria-label="Close camera" style={{width:44,height:44,borderRadius:'50%',border:'1px solid rgba(230,207,161,0.35)',background:'transparent',color:'#FFFFFF',display:'flex',alignItems:'center',justifyContent:'center'}}>
              <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </div>
          <div style={{position:'relative',width:'100%',aspectRatio:'9/12',borderRadius:16,overflow:'hidden',background:'#3A2C25'}}>
            <div style={{position:'absolute',left:10,top:8,fontSize:10,color:'#E2D3BE',fontFamily:'ui-monospace,Menlo,monospace'}}>CAM-01 · 20:42:17</div>
            {zones.map(z=>(
              <div key={z.label} style={{position:'absolute',left:z.x,top:z.y,width:z.w,height:z.h,border:z.border,borderRadius:6}}>
                <span style={{position:'absolute',left:5,top:4,padding:'1px 5px',borderRadius:4,background:z.fill,color:z.text,fontSize:10,fontWeight:700}}>{z.label}</span>
              </div>
            ))}
            {people.map((p,i)=>(
              <div key={i} style={{position:'absolute',left:p.x,top:p.y,width:p.w,height:p.h,border:`2px solid ${p.color}`,borderRadius:4}} />
            ))}
          </div>
          <div style={{fontSize:12,color:'#C2AE98',lineHeight:1.5}}>Privacy view: people shown as boxes only. Champagne = guest, blue = staff. Nothing is recorded.</div>
        </section>
      )}
    </div>
  );
}
