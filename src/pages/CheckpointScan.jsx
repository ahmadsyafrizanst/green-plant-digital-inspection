import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { submitInspection } from "../lib/inspection";

export default function CheckpointScan() {
  const { token } = useParams(),
    navigate = useNavigate();
  const { profile } = useAuth();
  const [checkpoint, setCheckpoint] = useState(null),
    [items, setItems] = useState([]);
  const [teams, setTeams] = useState([]),
    [shifts, setShifts] = useState([]);
  const [teamId, setTeamId] = useState(""),
    [shiftId, setShiftId] = useState("");
  const [answers, setAnswers] = useState({}),
    [note, setNote] = useState("");
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  useEffect(() => {
    load();
  }, [token]);
  async function load() {
    setLoading(true);
    setError("");
    const { data: cp, error: ce } = await supabase
      .from("checkpoints")
      .select("*, inspection_areas(area_name,area_code)")
      .eq("qr_token", decodeURIComponent(token))
      .eq("is_active", true)
      .maybeSingle();
    if (ce || !cp) {
      setError("Checkpoint tidak ditemukan atau sudah tidak aktif.");
      setLoading(false);
      return;
    }
    const [{ data: it, error: ie }, { data: t }, { data: s }] =
      await Promise.all([
        supabase
          .from("inspection_items")
          .select("id,item_code,item_name,is_required,sort_order")
          .eq("checkpoint_id", cp.id)
          .eq("is_active", true)
          .order("sort_order"),
        supabase
          .from("teams")
          .select("id,team_code,team_name")
          .eq("is_active", true)
          .order("team_code"),
        supabase
          .from("shifts")
          .select("id,shift_code,shift_name,start_time,end_time")
          .eq("is_active", true)
          .order("shift_code"),
      ]);
    if (ie) {
      setError(ie.message);
    } else {
      setCheckpoint(cp);
      setItems(it || []);
      setTeams(t || []);
      setShifts(s || []);
      setAnswers(
        Object.fromEntries(
          (it || []).map((x) => [
            x.id,
            {
              item_id: x.id,
              item_name: x.item_name,
              result: "normal",
              note: "",
              file: null,
            },
          ]),
        ),
      );
    }
    setLoading(false);
  }
  const abnormalCount = useMemo(
    () => Object.values(answers).filter((x) => x.result === "abnormal").length,
    [answers],
  );
  function change(id, patch) {
    setAnswers((prev) => {
      const current = prev[id] || {};

      const next = {
        ...current,
        ...patch,
      };

      // Jika status bukan abnormal,
      // foto dan catatan abnormal dibersihkan.
      if (patch.result && patch.result !== "abnormal") {
        next.file = null;
        next.note = "";
      }

      return {
        ...prev,
        [id]: next,
      };
    });
  }
  async function save(e) {
    e.preventDefault();
    setError("");
    if (!teamId || !shiftId) {
      setError("Pilih tim dan shift yang sedang bertugas.");
      return;
    }
    if (!items.length) {
      setError("Checkpoint belum memiliki item checklist aktif.");
      return;
    }
    const list = items.map((x) => answers[x.id]);
    if (list.some((x) => !x.result)) {
      setError("Semua checklist harus diisi.");
      return;
    }
    setSaving(true);
    try {
      await submitInspection({
        checkpointId: checkpoint.id,
        teamId: Number(teamId),
        shiftId: Number(shiftId),
        note,
        answers: list,
      });
      setDone(true);
    } catch (err) {
      const msg = String(err.message || "Gagal menyimpan inspeksi.");
      setError(
        msg.includes("uq_checkpoint_shift_team_date") ||
          msg.includes("duplicate key") ||
          msg.includes("already inspected")
          ? "Checkpoint ini sudah diinspeksi oleh tim tersebut pada shift dan tanggal operasional yang sama."
          : msg,
      );
    } finally {
      setSaving(false);
    }
  }
  if (loading)
    return (
      <div className="loading-screen">
        <Loader2 className="spin" /> Memuat checkpoint...
      </div>
    );
  if (error && !checkpoint)
    return (
      <div className="page">
        <div className="alert danger">{error}</div>
        <button className="btn-secondary" onClick={() => navigate("/scan")}>
          <ArrowLeft size={16} /> Kembali
        </button>
      </div>
    );
  if (done)
    return (
      <div className="success-card">
        <div className="success-icon">
          <CheckCircle2 size={34} />
        </div>
        <h1>Inspeksi berhasil disimpan</h1>
        <p>
          Data inspeksi checkpoint {checkpoint.checkpoint_code} sudah tercatat.
        </p>
        <button className="btn-primary" onClick={() => navigate("/scan")}>
          Kembali ke Scan
        </button>
      </div>
    );
  return (
    <div className="page">
      <button className="back-link" onClick={() => navigate("/scan")}>
        <ArrowLeft size={16} /> Kembali ke scanner
      </button>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {checkpoint.checkpoint_code} ·{" "}
            {checkpoint.inspection_areas?.area_name}
          </span>
          <h1>{checkpoint.checkpoint_name}</h1>
          <p>
            {checkpoint.instruction ||
              "Lakukan pemeriksaan sesuai kondisi aktual di lapangan."}
          </p>
        </div>
        <span className="pill success">Checkpoint aktif</span>
      </div>
      <form onSubmit={save} className="inspection-form">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">PETUGAS</span>
              <h2>Informasi penugasan</h2>
            </div>
          </div>
          <div className="form-grid three">
            <div>
              <label>Nama operator</label>
              <input value={profile?.full_name || ""} disabled />
            </div>
            <div>
              <label>Tim bertugas *</label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                required
              >
                <option value="">Pilih tim</option>
                {teams.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.team_code} — {x.team_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Shift bertugas *</label>
              <select
                value={shiftId}
                onChange={(e) => setShiftId(e.target.value)}
                required
              >
                <option value="">Pilih shift</option>
                {shifts.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.shift_code} — {x.shift_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="muted small">
            Tim dan shift dipilih sesuai kondisi aktual, termasuk lembur atau
            pengganti jadwal.
          </p>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CHECKLIST</span>
              <h2>Item pemeriksaan ({items.length})</h2>
            </div>
            <span className="pill warning">{abnormalCount} abnormal</span>
          </div>
          <div className="checklist-list">
            {items.map((item, index) => {
              const a = answers[item.id] || {};
              return (
                <article className="checklist-item" key={item.id}>
                  <div className="checklist-title">
                    <span className="item-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <strong>{item.item_name}</strong>
                      {item.is_required && <small>Wajib diperiksa</small>}
                    </div>
                  </div>
                  <div className="result-options">
                    <label
                      className={a.result === "normal" ? "selected normal" : ""}
                    >
                      <input
                        type="radio"
                        name={`r-${item.id}`}
                        checked={a.result === "normal"}
                        onChange={() =>
                          change(item.id, {
                            result: "normal",
                            note: "",
                            file: null,
                          })
                        }
                      />{" "}
                      Normal
                    </label>
                    <label
                      className={
                        a.result === "abnormal" ? "selected abnormal" : ""
                      }
                    >
                      <input
                        type="radio"
                        name={`r-${item.id}`}
                        checked={a.result === "abnormal"}
                        onChange={() => change(item.id, { result: "abnormal" })}
                      />{" "}
                      Abnormal
                    </label>
                    <label
                      className={
                        a.result === "not_applicable" ? "selected na" : ""
                      }
                    >
                      <input
                        type="radio"
                        name={`r-${item.id}`}
                        checked={a.result === "not_applicable"}
                        onChange={() =>
                          change(item.id, {
                            result: "not_applicable",
                            note: "",
                            file: null,
                          })
                        }
                      />{" "}
                      N/A
                    </label>
                  </div>
                  {a.result === "abnormal" && (
                    <div className="abnormal-fields">
                      <div>
                        <label>Catatan kondisi abnormal *</label>
                        <textarea
                          value={a.note}
                          onChange={(e) =>
                            change(item.id, { note: e.target.value })
                          }
                          placeholder="Jelaskan temuan aktual..."
                          required
                        />
                      </div>
                      <div>
                        <label className="upload-label">
                          <Camera size={17} /> Foto bukti *{" "}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            onChange={(e) =>
                              change(item.id, {
                                file: e.target.files?.[0] || null,
                              })
                            }
                          />
                        </label>
                        {a.file && (
                          <span className="file-name">{a.file.name}</span>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <label>Catatan umum (opsional)</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan tambahan untuk inspeksi ini..."
          />
        </section>
        {error && (
          <div className="alert danger">
            <AlertTriangle size={17} />
            {error}
          </div>
        )}
        <div className="submit-bar">
          <span className="muted small">Pemeriksa: {profile?.full_name}</span>
          <button className="btn-primary" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="spin" size={17} /> Menyimpan...
              </>
            ) : (
              <>
                <ClipboardCheck size={17} /> Kirim hasil inspeksi
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
