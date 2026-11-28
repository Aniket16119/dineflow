import { Link, useLocation } from 'react-router-dom';

export default function Header() {
  const { pathname } = useLocation();
  const nav = [
    { to: '/main', label: 'Floor map' },
    { to: '/waitlist', label: 'Waitlist' },
    { to: '/table-setup', label: 'Table setup' },
  ];
  return (
    <header style={{
      position:'sticky',top:0,zIndex:10,
      background:'rgba(59,42,34,0.82)',
      backdropFilter:'blur(18px) saturate(160%)',
      WebkitBackdropFilter:'blur(18px) saturate(160%)',
      borderBottom:'1px solid rgba(230,207,161,0.28)',
      boxShadow:'inset 0 1px 0 rgba(255,255,255,0.14), 0 6px 24px rgba(40,28,22,0.20)',
      padding:'14px 24px',display:'flex',flexWrap:'wrap',
      alignItems:'center',justifyContent:'space-between',gap:12
    }}>
      <Link to="/main" style={{
        display:'inline-flex',alignItems:'center',gap:8,
        padding:'8px 18px',border:'1px solid rgba(230,207,161,0.35)',
        borderRadius:999,color:'#FFFFFF',textDecoration:'none',
        fontSize:17,fontWeight:600
      }}>
        <span style={{width:9,height:9,borderRadius:'50%',background:'#E6CFA1',display:'inline-block'}} />
        DineFlow
      </Link>
      <nav aria-label="Main menu" style={{
        display:'flex',flexWrap:'wrap',gap:4,padding:5,
        border:'1px solid rgba(230,207,161,0.35)',borderRadius:999
      }}>
        {nav.map(n => (
          <Link key={n.to} to={n.to} aria-current={pathname===n.to?'page':undefined} style={{
            padding:'9px 22px',borderRadius:999,
            background:pathname===n.to?'rgba(230,207,161,0.20)':'transparent',
            color:pathname===n.to?'#FFFFFF':'#E2D3BE',
            textDecoration:'none',fontSize:14,
            fontWeight:pathname===n.to?500:400
          }}>{n.label}</Link>
        ))}
      </nav>
      <div style={{display:'flex',alignItems:'center',gap:16}}>
        <Link to="/login" style={{color:'#E2D3BE',textDecoration:'none',fontSize:13}}>Sign out</Link>
        <Link to="/staff" style={{
          padding:'9px 20px',border:'1px solid rgba(230,207,161,0.35)',
          borderRadius:999,color:'#FFFFFF',textDecoration:'none',fontSize:14
        }}>Staff app</Link>
      </div>
    </header>
  );
}
