import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, ClipboardList, RefreshCw } from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { supabase } from "../lib/supabase";
export default function Dashboard(){
 const [stats,setStats]=useState({total:0,abnormal:0,normal:0,checkpoints:0}),[daily,setDaily]=useState([]),[recent,setRecent]=useState([]),[busy,setBusy]=useState(true),[err,setErr]=useState("");
 async function load(){
  setBusy(true);setErr("");
  const today=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Jakarta"});
  const trendStart=new Date(Date.now()-6*86400000).toLocaleDateString("en-CA",{timeZone:"Asia/Jakarta"});
  const [{count:total,error:e1},{count:cp},{data:headers,error:e2},{data:latest},{data:trendRows}] = await Promise.all([
   supabase.from("inspection_headers").select("*",{count:"exact",head:true}).eq("operational_date",today),
   supabase.from("checkpoints").select("*",{count:"exact",head:true}).eq("is_active",true),
   supabase.from("inspection_details").select("result,inspection_headers!inner(operational_date)").eq("inspection_headers.operational_date",today),
   supabase.from("inspection_headers").select("id,operational_date,inspected_at,checkpoints(checkpoint_code,checkpoint_name),teams(team_code),shifts(shift_code),profiles(full_name),inspection_details(result)").order("inspected_at",{ascending:false}).limit(6),
   supabase.from("inspection_headers").select("operational_date").gte("operational_date",trendStart).order("operational_date")
  ]);
  if(e1||e2)setErr((e1||e2).message);
  const abnormal=(headers||[]).filter(x=>x.result==="abnormal").length,normal=(headers||[]).filter(x=>x.result==="normal").length;
  setStats({total:total||0,abnormal,normal,checkpoints:cp||0});
  const byDay={};(trendRows||[]).forEach(x=>{const day=x.operational_date;byDay[day]=(byDay[day]||0)+1;});
  setDaily(Object.entries(byDay).map(([date,total])=>({date:date.slice(5),total})));
  setRecent(latest||[]);setBusy(false);
 }
 useEffect(()=>{load();},[]);
 const pie=[{name:"Normal",value:stats.normal,color:"#16845b"},{name:"Abnormal",value:stats.abnormal,color:"#d95b55"}];
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">OVERVIEW OPERASIONAL</span><h1>Dashboard Monitoring</h1><p>Ringkasan pelaksanaan inspeksi Green Plant hari ini.</p></div><button className="btn-secondary" onClick={load}><RefreshCw size={16}/> Refresh</button></div>
 {err&&<div className="alert danger">{err}</div>}
 <div className="stats-grid"><div className="stat-card"><div className="stat-icon green"><ClipboardList/></div><span>Inspeksi hari ini</span><strong>{stats.total}</strong><small>Submit inspeksi</small></div><div className="stat-card"><div className="stat-icon red"><AlertTriangle/></div><span>Temuan abnormal</span><strong>{stats.abnormal}</strong><small>Item abnormal</small></div><div className="stat-card"><div className="stat-icon teal"><CheckCircle2/></div><span>Item normal</span><strong>{stats.normal}</strong><small>Item normal</small></div><div className="stat-card"><div className="stat-icon blue"><Activity/></div><span>Checkpoint aktif</span><strong>{stats.checkpoints}</strong><small>Titik terdaftar</small></div></div>
 <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">AKTIVITAS</span><h2>Inspeksi terbaru</h2></div></div><div className="chart-box"><ResponsiveContainer width="100%" height={250}><BarChart data={daily}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="date"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="total" fill="#16845b" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div></section>
 <section className="panel"><div className="panel-heading"><div><span className="eyebrow">KONDISI ITEM</span><h2>Normal vs abnormal</h2></div></div><div className="chart-box"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={62} outerRadius={90} paddingAngle={4}>{pie.map(x=><Cell key={x.name} fill={x.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div><div className="legend-row"><span><i className="dot green-dot"/> Normal {stats.normal}</span><span><i className="dot red-dot"/> Abnormal {stats.abnormal}</span></div></section></div>
 <section className="panel"><div className="panel-heading"><div><span className="eyebrow">LIVE FEED</span><h2>Inspeksi terakhir</h2></div></div><div className="table-wrap"><table><thead><tr><th>Waktu</th><th>Checkpoint</th><th>Tim / Shift</th><th>Operator</th><th>Hasil</th></tr></thead><tbody>{recent.map(r=><tr key={r.id}><td>{new Date(r.inspected_at).toLocaleString("id-ID")}</td><td><strong>{r.checkpoints?.checkpoint_code}</strong><small className="table-sub">{r.checkpoints?.checkpoint_name}</small></td><td>{r.teams?.team_code} / {r.shifts?.shift_code}</td><td>{r.profiles?.full_name}</td><td>{(r.inspection_details||[]).filter(x=>x.result==="abnormal").length? <span className="pill danger-pill">Abnormal</span>:<span className="pill success">Normal</span>}</td></tr>)}</tbody></table>{!recent.length&&!busy&&<div className="empty-state">Belum ada inspeksi.</div>}</div></section>
 </div>
}
