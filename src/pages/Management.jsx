import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, RefreshCw, Users, Clock3, MapPin, X } from "lucide-react";
import { supabase } from "../lib/supabase";

const CONFIG={
  teams:{title:"Manajemen Tim",desc:"Kelola tim yang bertugas di area Green Plant.",table:"teams",icon:Users,fields:[["team_code","Kode tim"],["team_name","Nama tim"]],columns:["team_code","team_name"]},
  shifts:{title:"Manajemen Shift",desc:"Atur kode dan jam operasional shift.",table:"shifts",icon:Clock3,fields:[["shift_code","Kode shift"],["shift_name","Nama shift"],["start_time","Mulai (HH:MM)"],["end_time","Selesai (HH:MM)"]],columns:["shift_code","shift_name","start_time","end_time"]},
  areas:{title:"Manajemen Area",desc:"Kelola area atau zona inspeksi.",table:"inspection_areas",icon:MapPin,fields:[["area_code","Kode area"],["area_name","Nama area"],["description","Deskripsi"]],columns:["area_code","area_name","description"]}
};
export default function Management({kind}){
 const c=CONFIG[kind],Icon=c.icon;const [rows,setRows]=useState([]),[form,setForm]=useState({}),[editing,setEditing]=useState(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState("");
 async function load(){setBusy(true);const {data,error}=await supabase.from(c.table).select("*").order(c.columns[0]);if(error)setErr(error.message);else setRows(data||[]);setBusy(false);}
 useEffect(()=>{load();},[kind]);
 function start(row=null){setEditing(row?.id??null);setForm(row?Object.fromEntries(c.fields.map(([k])=>[k,row[k]??""])):{});setOpen(true);setErr("");}
 async function save(e){e.preventDefault();setBusy(true);setErr("");const payload={...form};if(kind==="shifts"){payload.start_time=payload.start_time||null;payload.end_time=payload.end_time||null;}const q=editing?supabase.from(c.table).update(payload).eq("id",editing):supabase.from(c.table).insert(payload);const {error}=await q;if(error)setErr(error.message);else{setOpen(false);load();}setBusy(false);}
 async function toggle(row){const {error}=await supabase.from(c.table).update({is_active:!row.is_active}).eq("id",row.id);if(error)setErr(error.message);else load();}
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">MASTER DATA</span><h1>{c.title}</h1><p>{c.desc}</p></div><button className="btn-primary" onClick={()=>start()}><Plus size={17}/> Tambah data</button></div>
  {err&&<div className="alert danger">{err}</div>}
  <section className="panel"><div className="panel-heading"><h2><Icon size={18}/> Data {kind==="areas"?"area":kind==="teams"?"tim":"shift"}</h2><button className="icon-button" onClick={load}><RefreshCw size={16}/></button></div>
  <div className="table-wrap"><table><thead><tr>{c.fields.map(([k,l])=><th key={k}>{l}</th>)}<th>Status</th><th>Aksi</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>{c.fields.map(([k])=><td key={k}>{row[k]||"—"}</td>)}<td><span className={`pill ${row.is_active?"success":"muted-pill"}`}>{row.is_active?"Aktif":"Nonaktif"}</span></td><td className="actions"><button className="icon-button" onClick={()=>start(row)} title="Edit"><Pencil size={15}/></button><button className="icon-button" onClick={()=>toggle(row)} title={row.is_active?"Nonaktifkan":"Aktifkan"}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!rows.length&&!busy&&<div className="empty-state">Belum ada data.</div>}</div></section>
  {open&&<div className="modal-backdrop"><form className="modal-card" onSubmit={save}><div className="modal-heading"><h2>{editing?"Edit":"Tambah"} {kind==="areas"?"area":kind==="teams"?"tim":"shift"}</h2><button type="button" className="icon-button" onClick={()=>setOpen(false)}><X size={18}/></button></div>{c.fields.map(([k,l])=><div className="field" key={k}><label>{l}</label>{k==="description"?<textarea value={form[k]||""} onChange={e=>setForm({...form,[k]:e.target.value})}/>:<input type={k.includes("time")?"time":"text"} required={k!=="description"} value={form[k]||""} onChange={e=>setForm({...form,[k]:e.target.value})}/>}</div>)}{err&&<p className="form-error">{err}</p>}<div className="modal-actions"><button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Batal</button><button className="btn-primary" disabled={busy}>Simpan</button></div></form></div>}
 </div>
}
