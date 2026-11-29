import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Activity, ClipboardCheck, LayoutDashboard, LogOut, QrCode, Users, UsersRound, Clock3, MapPin, ChevronRight } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
export default function AppShell(){
 const {profile,signOut}=useAuth(),navigate=useNavigate();
 async function logout(){await signOut();navigate("/login");}
 const links=[
  {to:"/",label:"Dashboard",icon:LayoutDashboard,roles:["admin","supervisor"]},
  {to:"/scan",label:"Scan Checkpoint",icon:QrCode,roles:["admin","supervisor","operator"]},
  {to:"/history",label:"Riwayat & Laporan",icon:ClipboardCheck,roles:["admin","supervisor","operator"]},
  {to:"/checkpoints",label:"Checkpoint & QR",icon:Activity,roles:["admin","supervisor"]},
  {to:"/teams",label:"Manajemen Tim",icon:UsersRound,roles:["admin","supervisor"]},
  {to:"/shifts",label:"Manajemen Shift",icon:Clock3,roles:["admin","supervisor"]},
  {to:"/areas",label:"Manajemen Area",icon:MapPin,roles:["admin","supervisor"]},
  {to:"/users",label:"Manajemen Pengguna",icon:Users,roles:["admin"]}
 ];
 return <div className="app-shell"><aside className="sidebar"><div className="brand"><div className="brand-mark"><Activity size={22}/></div><div><strong>GREEN PLANT</strong><span>Digital Inspection</span></div></div><div className="nav-caption">MENU UTAMA</div><nav>{links.filter(x=>x.roles.includes(profile?.role)).map(({to,label,icon:Icon})=><NavLink key={to} to={to} end={to==="/"} className={({isActive})=>isActive?"nav-link active":"nav-link"}><Icon size={18}/><span>{label}</span>{to==="/scan"&&<ChevronRight className="nav-arrow" size={14}/>}</NavLink>)}</nav><div className="sidebar-bottom"><div className="user-mini"><div className="avatar">{(profile?.full_name||"U").slice(0,1).toUpperCase()}</div><div className="user-mini-info"><strong>{profile?.full_name||"Pengguna"}</strong><span>{profile?.role||"—"}</span></div></div><button className="logout-button" onClick={logout}><LogOut size={17}/> Keluar</button></div></aside><main className="main-area"><header className="topbar"><div><span className="topbar-kicker">GREEN PLANT OPERATIONS</span><strong>Inspection Management</strong></div><div className="topbar-status"><span className="online-dot"/> Sistem aktif</div></header><div className="page-content"><Outlet/></div></main></div>;
}
