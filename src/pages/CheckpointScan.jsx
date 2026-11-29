import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Trash2,
  ImagePlus,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { submitInspection } from "../lib/inspection";

export default function CheckpointScan() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [checkpoint, setCheckpoint] = useState(null);
  const [items, setItems] = useState([]);

  const [teams, setTeams] = useState([]);
  const [shifts, setShifts] = useState([]);

  const [teamId, setTeamId] = useState("");
  const [shiftId, setShiftId] = useState("");

  // Temuan abnormal saja
  const [findings, setFindings] = useState([]);

  const [note, setNote] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    load();
  }, [token]);

  // =========================================
  // LOAD CHECKPOINT, ITEM, TIM, DAN SHIFT
  // =========================================
  async function load() {
    setLoading(true);
    setError("");

    try {
      const decodedToken = decodeURIComponent(token);

      const { data: cp, error: ce } = await supabase
        .from("checkpoints")
        .select("*, inspection_areas(area_name,area_code)")
        .eq("qr_token", decodedToken)
        .eq("is_active", true)
        .maybeSingle();

      if (ce) throw ce;

      if (!cp) {
        throw new Error("Checkpoint tidak ditemukan atau sudah tidak aktif.");
      }

      const [
        { data: it, error: ie },
        { data: t, error: te },
        { data: s, error: se },
      ] = await Promise.all([
        supabase
          .from("inspection_items")
          .select("id,item_code,item_name,is_required,sort_order")
          .eq("checkpoint_id", cp.id)
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),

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

      if (ie) throw ie;
      if (te) throw te;
      if (se) throw se;

      setCheckpoint(cp);
      setItems(it || []);
      setTeams(t || []);
      setShifts(s || []);
    } catch (err) {
      console.error("Load checkpoint error:", err);
      setError(err.message || "Gagal memuat data checkpoint.");
    } finally {
      setLoading(false);
    }
  }

  // =========================================
  // TAMBAH TEMUAN
  // =========================================
  function addFinding() {
    setFindings((prev) => [
      ...prev,
      {
        item_id: "",
        note: "",
        file: null,
      },
    ]);
  }

  // =========================================
  // UPDATE TEMUAN
  // =========================================
  function updateFinding(index, patch) {
    setFindings((prev) =>
      prev.map((finding, i) =>
        i === index
          ? {
              ...finding,
              ...patch,
            }
          : finding,
      ),
    );
  }

  // =========================================
  // HAPUS TEMUAN
  // =========================================
  function removeFinding(index) {
    setFindings((prev) => prev.filter((_, i) => i !== index));
  }

  // =========================================
  // VALIDASI TEMUAN
  // =========================================
  function validateFindings() {
    const validFindings = findings.filter(
      (finding) => finding.item_id || finding.note.trim() || finding.file,
    );

    for (let i = 0; i < validFindings.length; i++) {
      const finding = validFindings[i];

      if (!finding.item_id) {
        throw new Error(`Pilih item untuk temuan nomor ${i + 1}.`);
      }

      if (!finding.note.trim()) {
        throw new Error(
          `Deskripsi abnormal temuan nomor ${i + 1} wajib diisi.`,
        );
      }

      if (!finding.file) {
        throw new Error(`Foto bukti temuan nomor ${i + 1} wajib diunggah.`);
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

      if (!allowedTypes.includes(finding.file.type)) {
        throw new Error(
          `Format foto temuan nomor ${i + 1} harus JPG, PNG, atau WebP.`,
        );
      }

      if (finding.file.size > 5 * 1024 * 1024) {
        throw new Error(`Ukuran foto temuan nomor ${i + 1} maksimal 5 MB.`);
      }
    }

    // Pastikan tidak ada item yang dipilih dua kali
    const selectedItems = validFindings.map((finding) =>
      String(finding.item_id),
    );

    if (new Set(selectedItems).size !== selectedItems.length) {
      throw new Error(
        "Item yang sama tidak boleh dipilih lebih dari satu kali.",
      );
    }

    return validFindings;
  }

  // =========================================
  // SIMPAN INSPEKSI
  // =========================================
  async function save(event) {
    event.preventDefault();

    if (saving) return;

    setError("");

    try {
      if (!teamId) {
        throw new Error("Silakan pilih tim bertugas.");
      }

      if (!shiftId) {
        throw new Error("Silakan pilih shift bertugas.");
      }

      if (!items.length) {
        throw new Error("Checkpoint belum memiliki item pemeriksaan aktif.");
      }

      const validFindings = validateFindings();

      setSaving(true);

      await submitInspection({
        checkpointId: checkpoint.id,
        teamId: Number(teamId),
        shiftId: Number(shiftId),
        note,
        findings: validFindings.map((finding) => ({
          item_id: Number(finding.item_id),
          note: finding.note.trim(),
          file: finding.file,
        })),
      });

      setDone(true);
    } catch (err) {
      console.error("Submit inspection error:", err);

      setError(err.message || "Gagal menyimpan data inspeksi.");

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      setSaving(false);
    }
  }

  // =========================================
  // LOADING
  // =========================================
  if (loading) {
    return (
      <div className="loading-screen">
        <Loader2 className="spin" />
        Memuat checkpoint...
      </div>
    );
  }

  // =========================================
  // CHECKPOINT ERROR
  // =========================================
  if (error && !checkpoint) {
    return (
      <div className="page">
        <div className="alert danger">
          <AlertTriangle size={17} />
          {error}
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => navigate("/scan")}
        >
          <ArrowLeft size={16} />
          Kembali
        </button>
      </div>
    );
  }

  // =========================================
  // SUCCESS
  // =========================================
  if (done) {
    return (
      <div className="success-card">
        <div className="success-icon">
          <CheckCircle2 size={34} />
        </div>

        <h1>Inspeksi berhasil disimpan</h1>

        <p>
          Data inspeksi checkpoint <strong>{checkpoint.checkpoint_code}</strong>{" "}
          sudah tercatat.
        </p>

        <p className="muted small">
          Jumlah temuan abnormal:{" "}
          {findings.filter((f) => f.item_id || f.note.trim() || f.file).length}
        </p>

        <button
          type="button"
          className="btn-primary"
          onClick={() => navigate("/scan")}
        >
          Kembali ke Scan
        </button>
      </div>
    );
  }

  // =========================================
  // MAIN PAGE
  // =========================================
  return (
    <div className="page">
      <button
        type="button"
        className="back-link"
        onClick={() => navigate("/scan")}
      >
        <ArrowLeft size={16} />
        Kembali ke scanner
      </button>

      {/* HEADER CHECKPOINT */}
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
        {/* =================================
            INFORMASI PETUGAS
        ================================= */}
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

        {/* =================================
            TEMUAN ABNORMAL
        ================================= */}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">HASIL PEMERIKSAAN</span>

              <h2>Temuan abnormal</h2>

              <p className="muted small">
                Catat hanya item yang ditemukan dalam kondisi tidak normal.
              </p>
            </div>

            <span className="pill warning">
              {
                findings.filter((f) => f.item_id || f.note.trim() || f.file)
                  .length
              }{" "}
              temuan
            </span>
          </div>

          {/* INFO JIKA TIDAK ADA TEMUAN */}
          {findings.length === 0 && (
            <div className="no-findings">
              <div className="no-findings-icon">
                <CheckCircle2 size={25} />
              </div>

              <div>
                <strong>Belum ada temuan abnormal</strong>

                <p>
                  Jika seluruh kondisi peralatan normal, Anda tidak perlu
                  menambahkan temuan. Inspeksi tetap dapat dikirim.
                </p>
              </div>
            </div>
          )}

          {/* DAFTAR TEMUAN */}
          <div className="findings-list">
            {findings.map((finding, index) => {
              const selectedItemIds = findings
                .filter((_, i) => i !== index)
                .map((f) => String(f.item_id));

              return (
                <article className="finding-card" key={index}>
                  <div className="finding-card-header">
                    <div className="finding-number">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="finding-heading">
                      <strong>Temuan abnormal #{index + 1}</strong>

                      <small>Lengkapi informasi dan foto bukti.</small>
                    </div>

                    <button
                      type="button"
                      className="btn-icon-danger"
                      title="Hapus temuan"
                      onClick={() => removeFinding(index)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <div className="finding-fields">
                    {/* PILIH ITEM */}
                    <div>
                      <label>Item / Peralatan *</label>

                      <select
                        value={finding.item_id}
                        onChange={(e) =>
                          updateFinding(index, {
                            item_id: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">Pilih item pemeriksaan</option>

                        {items.map((item) => (
                          <option
                            key={item.id}
                            value={item.id}
                            disabled={selectedItemIds.includes(String(item.id))}
                          >
                            {item.item_code ? `${item.item_code} — ` : ""}
                            {item.item_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* DESKRIPSI */}
                    <div>
                      <label>Deskripsi kondisi abnormal *</label>

                      <textarea
                        rows={3}
                        value={finding.note}
                        onChange={(e) =>
                          updateFinding(index, {
                            note: e.target.value,
                          })
                        }
                        placeholder="Jelaskan kondisi abnormal yang ditemukan..."
                        required
                      />
                    </div>

                    {/* FOTO */}
                    <div>
                      <label className="upload-label">
                        <Camera size={17} />
                        Foto bukti *
                      </label>

                      <label className="finding-upload">
                        <ImagePlus size={23} />

                        <span>
                          {finding.file
                            ? finding.file.name
                            : "Pilih atau ambil foto bukti"}
                        </span>

                        <small>JPG, PNG, atau WebP · Maksimal 5 MB</small>

                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          capture="environment"
                          onChange={(e) =>
                            updateFinding(index, {
                              file: e.target.files?.[0] || null,
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* TOMBOL TAMBAH */}
          <button
            type="button"
            className="btn-add-finding"
            onClick={addFinding}
            disabled={items.length === 0}
          >
            <Plus size={17} />
            Tambah Temuan Abnormal
          </button>

          {items.length === 0 && (
            <p className="muted small">
              Belum ada item checklist aktif pada checkpoint ini.
            </p>
          )}
        </section>

        {/* =================================
            CATATAN UMUM
        ================================= */}
        <section className="panel">
          <label>Catatan umum (opsional)</label>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan tambahan untuk inspeksi ini..."
            rows={3}
          />
        </section>

        {/* =================================
            ERROR MESSAGE
        ================================= */}
        {error && (
          <div className="alert danger">
            <AlertTriangle size={17} />
            {error}
          </div>
        )}

        {/* =================================
            SUBMIT
        ================================= */}
        <div className="submit-bar">
          <span className="muted small">
            Pemeriksa: {profile?.full_name || "-"}
          </span>

          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="spin" size={17} />
                Menyimpan...
              </>
            ) : (
              <>
                <ClipboardCheck size={17} />
                Kirim hasil inspeksi
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
