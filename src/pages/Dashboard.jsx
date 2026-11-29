import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, ClipboardList, QrCode, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

export default function Dashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({ checkpoints: 0, today: 0, abnormal: 0, teams: 0 });
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function load() {
    if (!supabase) return;
    setLoading(true);
    setMessage("");
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const [cp, inspections, abnormal, teams, rows] = await Promise.all([
      supabase.from("checkpoints").select("id", {count:"exact", head:true}).eq("is_active", true),
      supabase.from("inspection_headers").select("id", {count:"exact", head:true}).eq("operational_date", today),
      supabase.from("inspection_details").select("id", {count:"exact", head:true}).eq("result", "abnormal"),
      supabase.from("teams").select("id", {count:"exact", head:true}).eq("is_active", true),
      supabase.from("inspection_headers").select("id, operational_date, inspected_at, status, profiles(full_name), teams(team_name), shifts(shift_name), checkpoints(checkpoint_code, checkpoint_name)").order("inspected_at", {ascending:false}).limit(6)
    ]);
    const err = cp.error || inspections.error || abnormal.error || teams.error || rows.error;
    if (err) setMessage(err.message);
    setStats({checkpoints:cp.count || 0, today:inspections.count || 0, abnormal:abnormal.count || 0, teams:teams.count || 0});
    setRecent(rows.data || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const cards = [
    {label:"Checkpoint Aktif",value:stats.checkpoints,icon:QrCode,tone:"green"},
    {label:"Inspeksi Hari Ini",value:stats.today,icon:ClipboardList,tone:"blue"},
    {label:"Temuan Abnormal",value:stats.abnormal,icon:AlertTriangle,tone:"orange"},
    {label:"Tim Aktif",value:stats.teams,icon:Activity,tone:"purple"}
  ];

  return <div className="dashboard-page">
    <div className="page-heading"><div><span className="eyebrow">OVERVIEW</span><h1>Dashboard Inspeksi</h1><p>Selamat datang, {profile?.full_name}. Berikut ringkasan aktivitas Green Plant.</p></div><button className="secondary-button" onClick={load}><RefreshCw size={16}/> Refresh</button></div>
    {message && <div className="alert-error">{message}</div>}
    <div className="stats-grid">{cards.map(({label,value,icon:Icon,tone})=><div className="stat-card" key={label}><div className={`stat-icon ${tone}`}><Icon size={20}/></div><div><span>{label}</span><strong>{loading?"—":value}</strong></div></div>)}</div>
    <div className="content-grid">
      <section className="panel recent-panel">
        <div className="panel-heading"><div><h3>Inspeksi Terbaru</h3><p>Aktivitas inspeksi yang baru tercatat</p></div><span className="panel-icon"><ClipboardList size={19}/></span></div>
        {loading ? <div className="empty-state">Memuat data...</div> : recent.length === 0 ? <div className="empty-state"><CheckCircle2 size={28}/><strong>Belum ada inspeksi</strong><span>Data inspeksi akan muncul setelah operator mengirim checklist.</span></div> :
          <div className="table-wrap"><table><thead><tr><th>Checkpoint</th><th>Operator</th><th>Tim / Shift</th><th>Waktu</th><th>Status</th></tr></thead><tbody>{recent.map(row=><tr key={row.id}><td><strong>{row.checkpoints?.checkpoint_code || "—"}</strong><small>{row.checkpoints?.checkpoint_name || ""}</small></td><td>{row.profiles?.full_name || "—"}</td><td>{row.teams?.team_name || "—"}<small>{row.shifts?.shift_name || ""}</small></td><td>{new Date(row.inspected_at).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"})}</td><td><span className={`status-pill ${row.status}`}>{row.status}</span></td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel quick-panel">
        <div className="panel-heading"><div><h3>Akses Cepat</h3><p>Modul utama aplikasi</p></div></div>
        <div className="quick-item"><div className="quick-icon"><QrCode size={19}/></div><div><strong>Scan Checkpoint</strong><span>Mulai inspeksi melalui QR Code</span></div></div>
        <div className="quick-item"><div className="quick-icon"><ClipboardList size={19}/></div><div><strong>Riwayat Inspeksi</strong><span>Lihat pencatatan dan hasil inspeksi</span></div></div>
        <div className="quick-tip"><AlertTriangle size={17}/><span>Temuan abnormal harus disertai foto bukti dan catatan pemeriksaan.</span></div>
      </section>
    </div>
  </div>;
}
