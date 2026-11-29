import { useEffect, useState } from "react";
import { Plus, Pencil, QrCode, RefreshCw, X, ListChecks, Download, Trash2 } from "lucide-react";
import QRCode from "qrcode";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "../lib/supabase";
const appUrl=import.meta.env.VITE_APP_URL||window.location.origin;
export default function Checkpoints(){
 const [rows,setRows]=useState([]),[areas,setAreas]=useState([]),[items,setItems]=useState([]),[open,setOpen]=useState(false),[itemOpen,setItemOpen]=useState(false),[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[form,setForm]=useState({area_id:"",checkpoint_code:"",checkpoint_name:"",instruction:""}),[itemName,setItemName]=useState(""),[err,setErr]=useState(""),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);const [{data:d,error:e},{data:a}]=await Promise.all([supabase.from("checkpoints").select("*,inspection_areas(area_name,area_code)").order("checkpoint_code"),supabase.from("inspection_areas").select("id,area_name,area_code").eq("is_active",true).order("area_code")]);if(e)setErr(e.message);else setRows(d||[]);setAreas(a||[]);setBusy(false);}
 useEffect(()=>{load();},[]);
 function start(row=null){setEditing(row?.id||null);setForm(row?{area_id:String(row.area_id),checkpoint_code:row.checkpoint_code,checkpoint_name:row.checkpoint_name,instruction:row.instruction||""}:{area_id:areas[0]?.id?String(areas[0].id):"",checkpoint_code:"",checkpoint_name:"",instruction:""});setOpen(true);setErr("");}
 async function save(e){e.preventDefault();setBusy(true);setErr("");const payload={...form,area_id:Number(form.area_id)};const {error}=editing?await supabase.from("checkpoints").update(payload).eq("id",editing):await supabase.from("checkpoints").insert(payload);if(error)setErr(error.message);else{setOpen(false);load();}setBusy(false);}
 async function manageItems(row){setSelected(row);const {data,error}=await supabase.from("inspection_items").select("*").eq("checkpoint_id",row.id).order("sort_order");if(error)setErr(error.message);else setItems(data||[]);setItemOpen(true);}
 async function addItem(e){e.preventDefault();const {error}=await supabase.from("inspection_items").insert({checkpoint_id:selected.id,item_name:itemName,sort_order:items.length+1});if(error)setErr(error.message);else{setItemName("");manageItems(selected);}}
 async function toggleItem(row){const {error}=await supabase.from("inspection_items").update({is_active:!row.is_active}).eq("id",row.id);if(error)setErr(error.message);else manageItems(selected);}
 async function exportPdf(){
  const doc=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});doc.setFontSize(18);doc.text("GREEN PLANT - QR CHECKPOINT",14,18);doc.setFontSize(9);doc.text("Tempel QR Code pada titik inspeksi terkait.",14,25);
  let y=34;
  for(const cp of rows.filter(x=>x.is_active)){
   if(y>245){doc.addPage();y=20;}
   const url=`${appUrl}/scan/${cp.qr_token}`;
   const data=await QRCode.toDataURL(url,{width:320,margin:1});
   doc.setDrawColor(220);doc.roundedRect(12,y-5,186,53,3,3);
   doc.addImage(data,"PNG",16,y-2,43,43);
   doc.setFontSize(12);doc.text(`${cp.checkpoint_code} - ${cp.checkpoint_name}`,65,y+4,{maxWidth:125});
   doc.setFontSize(9);doc.text(`Area: ${cp.inspection_areas?.area_name||"-"}`,65,y+12);
   doc.text(`URL: ${url}`,65,y+20,{maxWidth:125});
   y+=60;
  }
  doc.save("QR-Checkpoint-Green-Plant.pdf");
 }
 return <div className="page"><div className="page-heading"><div><span className="eyebrow">KONFIGURASI INSPEKSI</span><h1>Manajemen Checkpoint</h1><p>Kelola titik inspeksi, checklist, dan cetak QR Code dalam PDF.</p></div><div className="heading-actions"><button className="btn-secondary" onClick={exportPdf} disabled={!rows.length}><Download size={17}/> QR PDF</button><button className="btn-primary" onClick={()=>start()}><Plus size={17}/> Tambah checkpoint</button></div></div>
 {err&&<div className="alert danger">{err}</div>}
 <section className="panel"><div className="panel-heading"><h2><QrCode size={18}/> Daftar checkpoint</h2><button className="icon-button" onClick={load}><RefreshCw size={16}/></button></div><div className="table-wrap"><table><thead><tr><th>Kode</th><th>Checkpoint</th><th>Area</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><strong>{r.checkpoint_code}</strong></td><td>{r.checkpoint_name}</td><td>{r.inspection_areas?.area_name}</td><td><span className={`pill ${r.is_active?"success":"muted-pill"}`}>{r.is_active?"Aktif":"Nonaktif"}</span></td><td className="actions"><button className="icon-button" title="Edit" onClick={()=>start(r)}><Pencil size={15}/></button><button className="icon-button" title="Checklist" onClick={()=>manageItems(r)}><ListChecks size={16}/></button><button className="icon-button" title="Aktif/nonaktif" onClick={async()=>{await supabase.from("checkpoints").update({is_active:!r.is_active}).eq("id",r.id);load();}}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!rows.length&&!busy&&<div className="empty-state">Belum ada checkpoint.</div>}</div></section>
 {open&&<div className="modal-backdrop"><form className="modal-card" onSubmit={save}><div className="modal-heading"><h2>{editing?"Edit":"Tambah"} checkpoint</h2><button type="button" className="icon-button" onClick={()=>setOpen(false)}><X size={18}/></button></div><div className="field"><label>Area</label><select required value={form.area_id} onChange={e=>setForm({...form,area_id:e.target.value})}><option value="">Pilih area</option>{areas.map(a=><option key={a.id} value={a.id}>{a.area_code} — {a.area_name}</option>)}</select></div>{[["checkpoint_code","Kode checkpoint"],["checkpoint_name","Nama checkpoint"],["instruction","Instruksi pemeriksaan"]].map(([k,l])=><div className="field" key={k}><label>{l}</label>{k==="instruction"?<textarea value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/>:<input required value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/>}</div>)}{err&&<p className="form-error">{err}</p>}<div className="modal-actions"><button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Batal</button><button className="btn-primary" disabled={busy}>Simpan</button></div></form></div>}
 {itemOpen&&<div className="modal-backdrop"><div className="modal-card"><div className="modal-heading"><div><h2>Checklist: {selected.checkpoint_code}</h2><p className="muted small">{selected.checkpoint_name}</p></div><button className="icon-button" onClick={()=>setItemOpen(false)}><X size={18}/></button></div><form className="inline-add" onSubmit={addItem}><input value={itemName} onChange={e=>setItemName(e.target.value)} placeholder="Nama item checklist" required/><button className="btn-primary"><Plus size={16}/></button></form><div className="item-admin-list">{items.map(i=><div key={i.id}><span>{i.item_name}</span><button className="btn-small" onClick={()=>toggleItem(i)}>{i.is_active?"Nonaktifkan":"Aktifkan"}</button></div>)}</div><div className="modal-actions"><button className="btn-secondary" onClick={()=>setItemOpen(false)}>Tutup</button></div></div></div>}
 </div>
}
