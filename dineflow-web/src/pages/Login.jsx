import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState('Manager');

  const handleLogin = (e) => {
    e.preventDefault();
    const dest = role === 'Staff' ? '/staff' : role === 'Admin' ? '/table-setup' : '/main';
    navigate(dest);
  };

  return (
    <div style={{
      minHeight:'100vh',background:'#3B2A22',display:'flex',flexWrap:'wrap',
      alignItems:'center',justifyContent:'center',gap:48,padding:'48px 24px',
      boxSizing:'border-box',fontFamily:'Inter,system-ui,sans-serif'
    }}>
      <div style={{flex:'1 1 320px',maxWidth:440,color:'#FFFFFF'}}>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <span style={{width:16,height:16,borderRadius:'50%',background:'#E6CFA1',display:'inline-block'}} />
          <span style={{fontSize:32,fontWeight:700}}>DineFlow</span>
        </div>
        <p style={{margin:'18px 0 0',fontSize:18,lineHeight:1.5,color:'#EBDDC8'}}>
          Live table status, cleaning alerts and an automated waitlist, from the cameras you already have.
        </p>
        <p style={{margin:'18px 0 0',fontSize:13,color:'#C2AE98'}}>
          No faces are recognised or stored. Only table events are saved.
        </p>
      </div>

      <form aria-label="Sign in" onSubmit={handleLogin} style={{
        flex:'1 1 320px',maxWidth:400,background:'#FFFFFF',borderRadius:16,
        padding:32,boxSizing:'border-box',display:'flex',flexDirection:'column',gap:16
      }}>
        <h1 style={{margin:0,fontSize:22,fontWeight:700}}>Sign in</h1>
        <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>
          Username
          <input type="text" defaultValue="manager01" placeholder="manager01" style={{
            minHeight:44,padding:'0 12px',border:'1px solid #DCCDB5',
            borderRadius:8,fontSize:14,fontFamily:'inherit'
          }} />
        </label>
        <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>
          Password
          <input type="password" defaultValue="••••••••" placeholder="••••••••" style={{
            minHeight:44,padding:'0 12px',border:'1px solid #DCCDB5',
            borderRadius:8,fontSize:14,fontFamily:'inherit'
          }} />
        </label>
        <label style={{display:'flex',flexDirection:'column',gap:6,fontSize:13,fontWeight:600}}>
          Role
          <select value={role} onChange={e => setRole(e.target.value)} style={{
            minHeight:44,padding:'0 10px',border:'1px solid #DCCDB5',
            borderRadius:8,fontSize:14,fontFamily:'inherit',background:'#FFFFFF'
          }}>
            <option>Manager</option>
            <option>Host</option>
            <option>Staff</option>
            <option>Admin</option>
          </select>
        </label>
        <button type="submit" style={{
          display:'flex',alignItems:'center',justifyContent:'center',
          minHeight:46,borderRadius:10,background:'#3B2A22',color:'#FFFFFF',
          fontSize:15,fontWeight:700,textDecoration:'none',marginTop:4,border:'none'
        }}>Sign in</button>
        <p style={{margin:0,fontSize:12,color:'#7A6455',textAlign:'center'}}>Each role sees only its own screens.</p>
      </form>
    </div>
  );
}
