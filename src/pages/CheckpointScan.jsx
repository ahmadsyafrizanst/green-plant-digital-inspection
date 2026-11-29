import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";

export default function CheckpointScan() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [checkpoint, setCheckpoint] = useState(null);
  const [items, setItems] = useState([]);
  const [teams, setTeams] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [teamId, setTeamId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [answers, setAnswers] = useState({});
  const [files, setFiles] = useState({});
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function load() {
      const [cp, tm, sh] = await Promise.all([
        supabase.from("checkpoints").select("id, checkpoint_code, checkpoint_name, instruction, inspection_areas(area_name)").eq("qr_token", token).eq("is_active", true).maybeSingle(),
        supabase.from("teams").select("id, team_name").eq("is_active", true).order("team_name"),
        supabase.from("shifts").select("id, shift_name").eq("is_active", true).order("id")
      ]);
      if (cp.error || !cp.data) { setError("QR Code tidak ditemukan atau checkpoint tidak aktif."); return; }
      setCheckpoint(cp.data);
      setTeams(tm.data || []);
      setShifts(sh.data || []);
      const { data: checklist, error: itemError } = await supabase.from("inspection_items").select("id, item_name, is_required, sort_order").eq("checkpoint_id", cp.data.id).eq("is_active", true).order("sort_order");
      if (itemError) setError(itemError.message);
      setItems(checklist || []);
    }
    load();
  }, [token]);

  function setAnswer(id, value) {
    setAnswers(prev => ({...prev, [id]:value}));
  }

  async function submit(e) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!teamId || !shiftId) return setError("Pilih tim dan shift terlebih dahulu.");
    if (items.some(item => item.is_required && !answers[item.id])) return setError("Lengkapi semua checklist wajib.");
    if (items.some(item => answers[item.id] === "abnormal" && (!files[item.id] || !notes[item.id]?.trim()))) return setError("Setiap temuan abnormal wajib disertai foto dan catatan.");
    setBusy(true);
    try {
      const { data: header, error: headerError } = await supabase.from("inspection_headers").insert({
        checkpoint_id: checkpoint.id, operator_id: user.id, team_id: Number(teamId), shift_id: Number(shiftId)
      }).select("id").single();
      if (headerError) throw headerError;

      for (const item of items) {
        if (!answers[item.id]) continue;
        const { data: detail, error: detailError } = await supabase.from("inspection_details").insert({
          inspection_id: header.id, item_id: item.id, result: answers[item.id],
          note: notes[item.id] || null
        }).select("id").single();
        if (detailError) throw detailError;

        const file = files[item.id];
        if (file) {
          if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("Foto harus JPG, PNG, atau WEBP.");
          if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran foto maksimal 5 MB.");
          const path = `${user.id}/${header.id}/${detail.id}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
          const { error: uploadError } = await supabase.storage.from("inspection-evidence").upload(path, file, {contentType:file.type, upsert:false});
          if (uploadError) throw uploadError;
          const { error: photoError } = await supabase.from("inspection_photos").insert({
            detail_id: detail.id, storage_path:path, original_file_name:file.name,
            mime_type:file.type, file_size_bytes:file.size, uploaded_by:user.id
          });
          if (photoError) throw photoError;
        }
      }
      setSuccess("Inspeksi berhasil dikirim.");
      setAnswers({}); setFiles({}); setNotes({});
    } catch (err) {
      if (err.code === "23505") setError("Checkpoint ini sudah diinspeksi oleh tim dan shift tersebut pada tanggal operasional ini.");
      else setError(err.message || "Gagal menyimpan inspeksi.");
    } finally { setBusy(false); }
  }

  if (error && !checkpoint) return <div className="form-page"><button className="text-button" onClick={()=>navigate("/scan")}><ArrowLeft size={16}/> Kembali</button><div className="alert-error">{error}</div></div>;
  if (!checkpoint) return <div className="loading-screen">Memuat checkpoint...</div>;

  return <div className="form-page">
    <button className="text-button" onClick={()=>navigate("/scan")}><ArrowLeft size={16}/> Kembali ke scan</button>
    <div className="page-heading"><div><span className="eyebrow">CHECKPOINT VERIFIED</span><h1>Form Inspeksi</h1><p>Isi hasil pemeriksaan sesuai kondisi aktual di lapangan.</p></div></div>
    <div className="checkpoint-banner"><div className="checkpoint-symbol"><CheckCircle2 size={23}/></div><div><span>{checkpoint.checkpoint_code} · {checkpoint.inspection_areas?.area_name}</span><strong>{checkpoint.checkpoint_name}</strong><small>{checkpoint.instruction || "Lakukan pemeriksaan sesuai checklist."}</small></div></div>
    {error && <div className="alert-error">{error}</div>}
    {success && <div className="alert-success">{success}</div>}
    <form className="inspection-form" onSubmit={submit}>
      <div className="form-section">
        <h3>Informasi Penugasan</h3>
        <div className="form-meta"><div><span>Operator</span><strong>{profile?.full_name}</strong></div><div><span>Tanggal</span><strong>{new Date().toLocaleDateString("id-ID",{timeZone:"Asia/Jakarta",dateStyle:"long"})}</strong></div></div>
        <div className="field-grid">
          <div><label>Shift *</label><select value={shiftId} onChange={e=>setShiftId(e.target.value)} required><option value="">Pilih shift</option>{shifts.map(x=><option key={x.id} value={x.id}>{x.shift_name}</option>)}</select></div>
          <div><label>Tim aktual *</label><select value={teamId} onChange={e=>setTeamId(e.target.value)} required><option value="">Pilih tim bertugas</option>{teams.map(x=><option key={x.id} value={x.id}>{x.team_name}</option>)}</select></div>
        </div>
      </div>
      <div className="form-section">
        <div className="section-title-row"><div><h3>Checklist Pemeriksaan</h3><p>Pilih kondisi aktual untuk setiap parameter.</p></div><span className="count-chip">{items.length} item</span></div>
        {items.length === 0 ? <div className="empty-state">Belum ada item checklist untuk checkpoint ini.</div> : items.map((item,index)=><div className="check-item" key={item.id}>
          <div className="check-item-title"><span>{String(index+1).padStart(2,"0")}</span><strong>{item.item_name}{item.is_required && <i> *</i>}</strong></div>
          <div className="result-options">
            <label className={answers[item.id]==="normal"?"selected normal":""}><input type="radio" name={`item-${item.id}`} checked={answers[item.id]==="normal"} onChange={()=>setAnswer(item.id,"normal")}/> Normal</label>
            <label className={answers[item.id]==="abnormal"?"selected abnormal":""}><input type="radio" name={`item-${item.id}`} checked={answers[item.id]==="abnormal"} onChange={()=>setAnswer(item.id,"abnormal")}/> Abnormal</label>
            <label className={answers[item.id]==="not_applicable"?"selected":""}><input type="radio" name={`item-${item.id}`} checked={answers[item.id]==="not_applicable"} onChange={()=>setAnswer(item.id,"not_applicable")}/> N/A</label>
          </div>
          {answers[item.id]==="abnormal" && <div className="abnormal-box"><div className="abnormal-title"><AlertTriangle size={16}/> Temuan abnormal – foto dan catatan wajib</div><label>Catatan temuan</label><textarea value={notes[item.id] || ""} onChange={e=>setNotes(p=>({...p,[item.id]:e.target.value}))} placeholder="Jelaskan kondisi yang ditemukan..." required/><label>Foto bukti (JPG/PNG/WEBP, maks. 5 MB)</label><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>setFiles(p=>({...p,[item.id]:e.target.files?.[0] || null}))} required/></div>}
        </div>)}
      </div>
      <button className="primary-button submit-inspection" disabled={busy || items.length===0}>{busy?"Mengirim inspeksi...":"Kirim Hasil Inspeksi"}</button>
    </form>
  </div>;
}
