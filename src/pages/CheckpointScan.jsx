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
  X,
  FileImage,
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

  const [findings, setFindings] = useState([]);
  const [note, setNote] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  // ==========================================
  // LOAD DATA
  // ==========================================
  useEffect(() => {
    let mounted = true;

    async function fetchData() {
      setLoading(true);
      setError("");

      try {
        const decodedToken = decodeURIComponent(token || "");

        const { data: cp, error: cpError } = await supabase
          .from("checkpoints")
          .select("*, inspection_areas(area_name,area_code)")
          .eq("qr_token", decodedToken)
          .eq("is_active", true)
          .maybeSingle();

        if (cpError) throw cpError;

        if (!cp) {
          throw new Error("Checkpoint tidak ditemukan atau sudah tidak aktif.");
        }

        const [
          { data: itemData, error: itemError },
          { data: teamData, error: teamError },
          { data: shiftData, error: shiftError },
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

        if (itemError) throw itemError;
        if (teamError) throw teamError;
        if (shiftError) throw shiftError;

        if (!mounted) return;

        setCheckpoint(cp);
        setItems(itemData || []);
        setTeams(teamData || []);
        setShifts(shiftData || []);
      } catch (err) {
        console.error("Load checkpoint:", err);

        if (mounted) {
          setError(err.message || "Gagal memuat data checkpoint.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchData();

    return () => {
      mounted = false;
    };
  }, [token]);

  // ==========================================
  // TAMBAH TEMUAN
  // ==========================================
  function addFinding() {
    if (!items.length) return;

    setError("");

    setFindings((prev) => [
      ...prev,
      {
        item_id: "",
        note: "",
        file: null,
      },
    ]);
  }

  // ==========================================
  // UPDATE TEMUAN
  // ==========================================
  function updateFinding(index, patch) {
    setFindings((prev) =>
      prev.map((finding, i) =>
        i === index ? { ...finding, ...patch } : finding,
      ),
    );
  }

  // ==========================================
  // HAPUS TEMUAN
  // ==========================================
  function removeFinding(index) {
    setFindings((prev) => prev.filter((_, i) => i !== index));
  }

  // ==========================================
  // VALIDASI TEMUAN
  // ==========================================
  function validateFindings() {
    const validFindings = findings.filter(
      (f) => f.item_id || f.note.trim() || f.file,
    );

    const selectedItems = [];

    validFindings.forEach((finding, index) => {
      if (!finding.item_id) {
        throw new Error(`Pilih item untuk temuan nomor ${index + 1}.`);
      }

      if (!finding.note.trim()) {
        throw new Error(
          `Deskripsi abnormal temuan nomor ${index + 1} wajib diisi.`,
        );
      }

      if (!finding.file) {
        throw new Error(`Foto bukti temuan nomor ${index + 1} wajib diunggah.`);
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

      if (!allowedTypes.includes(finding.file.type)) {
        throw new Error(
          `Format foto temuan ${index + 1} harus JPG, PNG, atau WebP.`,
        );
      }

      if (finding.file.size > 5 * 1024 * 1024) {
        throw new Error(`Foto temuan ${index + 1} melebihi batas 5 MB.`);
      }

      const itemId = String(finding.item_id);

      if (selectedItems.includes(itemId)) {
        throw new Error(
          "Item yang sama tidak boleh dipilih lebih dari satu kali.",
        );
      }

      selectedItems.push(itemId);
    });

    // Array kosong diperbolehkan:
    // berarti tidak ditemukan kondisi abnormal.
    return validFindings;
  }

  // ==========================================
  // MENDAPATKAN SHIFT BERJALAN
  // ==========================================
  function getCurrentShift(shiftsData) {
    const now = new Date();

    // Waktu lokal perangkat (Indonesia/WIB)
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    const currentTime = currentHour * 60 + currentMinute;

    let shiftCode;

    if (currentTime < 450) {
      // 00:00 - 07:29
      shiftCode = "1";
    } else if (currentTime < 960) {
      // 07:30 - 15:59
      shiftCode = "2";
    } else {
      // 16:00 - 23:59
      shiftCode = "3";
    }

    const selected = shiftsData.find(
      (shift) => String(shift.shift_code) === shiftCode,
    );

    return selected ? String(selected.id) : "";
  }

  // ==========================================
  // SIMPAN INSPEKSI
  // ==========================================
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

      if (!checkpoint) {
        throw new Error("Data checkpoint tidak ditemukan.");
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

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      console.error("Submit inspection:", err);

      setError(err.message || "Gagal menyimpan inspeksi.");

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // HITUNG TEMUAN TERISI
  // ==========================================
  const findingCount = findings.filter(
    (f) => f.item_id || f.note.trim() || f.file,
  ).length;

  // ==========================================
  // LOADING
  // ==========================================
  if (loading) {
    return (
      <div className="csi-loading">
        <Loader2 className="csi-spin" size={28} />
        <span>Memuat checkpoint...</span>

        <style>{styles}</style>
      </div>
    );
  }

  // ==========================================
  // ERROR CHECKPOINT
  // ==========================================
  if (error && !checkpoint) {
    return (
      <div className="csi-page">
        <div className="csi-alert csi-alert-danger">
          <AlertTriangle size={19} />
          <span>{error}</span>
        </div>

        <button
          type="button"
          className="csi-btn csi-btn-secondary"
          onClick={() => navigate("/scan")}
        >
          <ArrowLeft size={17} />
          Kembali ke scanner
        </button>

        <style>{styles}</style>
      </div>
    );
  }

  // ==========================================
  // SUCCESS
  // ==========================================
  if (done) {
    return (
      <div className="csi-page">
        <div className="csi-success">
          <div className="csi-success-icon">
            <CheckCircle2 size={42} />
          </div>

          <h1>Inspeksi berhasil disimpan</h1>

          <p>
            Data inspeksi checkpoint{" "}
            <strong>{checkpoint.checkpoint_code}</strong> telah berhasil
            dicatat.
          </p>

          <div className="csi-success-info">
            <div>
              <span>Checkpoint</span>
              <strong>{checkpoint.checkpoint_name}</strong>
            </div>

            <div>
              <span>Temuan abnormal</span>
              <strong>{findingCount} temuan</strong>
            </div>

            <div>
              <span>Status</span>
              <strong className="csi-text-success">Tersimpan</strong>
            </div>
          </div>

          <button
            type="button"
            className="csi-btn csi-btn-primary csi-btn-full"
            onClick={() => navigate("/scan")}
          >
            <ArrowLeft size={17} />
            Kembali ke scanner
          </button>
        </div>

        <style>{styles}</style>
      </div>
    );
  }

  // ==========================================
  // MAIN PAGE
  // ==========================================
  return (
    <div className="csi-page">
      <style>{styles}</style>

      {/* BACK */}
      <button
        type="button"
        className="csi-back"
        onClick={() => navigate("/scan")}
      >
        <ArrowLeft size={17} />
        Kembali ke scanner
      </button>

      {/* HEADER */}
      <header className="csi-header">
        <div className="csi-header-content">
          <div className="csi-header-meta">
            <span className="csi-code">{checkpoint.checkpoint_code}</span>

            <span className="csi-dot">•</span>

            <span>{checkpoint.inspection_areas?.area_name || "-"}</span>
          </div>

          <h1>{checkpoint.checkpoint_name}</h1>

          <p>
            {checkpoint.instruction ||
              "Lakukan pemeriksaan sesuai kondisi aktual di lapangan."}
          </p>
        </div>

        <span className="csi-active-badge">
          <span className="csi-status-dot"></span>
          Aktif
        </span>
      </header>

      {/* ERROR */}
      {error && (
        <div className="csi-alert csi-alert-danger">
          <AlertTriangle size={19} />
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Tutup pesan"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <form onSubmit={save}>
        {/* =====================================
            INFORMASI PETUGAS
        ===================================== */}
        <section className="csi-panel">
          <div className="csi-section-heading">
            <div className="csi-section-icon">
              <ClipboardCheck size={20} />
            </div>

            <div>
              <span className="csi-eyebrow">INFORMASI PETUGAS</span>
              <h2>Informasi penugasan</h2>
            </div>
          </div>

          <div className="csi-grid">
            <div className="csi-field">
              <label>Nama operator</label>

              <input type="text" value={profile?.full_name || ""} disabled />
            </div>

            <div className="csi-field">
              <label>Tim bertugas *</label>

              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                required
              >
                <option value="">Pilih tim</option>

                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.team_code} — {team.team_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="csi-field">
              <label>Shift bertugas *</label>

              <select
                value={shiftId}
                onChange={(e) => setShiftId(e.target.value)}
                required
              >
                <option value="">Pilih shift</option>

                {shifts.map((shift) => (
                  <option key={shift.id} value={shift.id}>
                    {shift.shift_code} — {shift.shift_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="csi-info-note">
            <AlertTriangle size={15} />
            <span>
              Tim dan shift dipilih sesuai kondisi aktual, termasuk lembur atau
              pengganti jadwal.
            </span>
          </div>
        </section>

        {/* =====================================
            TEMUAN ABNORMAL
        ===================================== */}
        <section className="csi-panel">
          <div className="csi-section-heading csi-findings-heading">
            <div className="csi-heading-left">
              <div className="csi-section-icon csi-warning-icon">
                <AlertTriangle size={20} />
              </div>

              <div>
                <span className="csi-eyebrow">HASIL PEMERIKSAAN</span>

                <h2>Temuan abnormal</h2>

                <p>Catat hanya kondisi yang tidak normal.</p>
              </div>
            </div>

            <span className="csi-count">{findingCount} temuan</span>
          </div>

          {/* EMPTY STATE */}
          {findings.length === 0 && (
            <div className="csi-empty">
              <div className="csi-empty-icon">
                <CheckCircle2 size={28} />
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

          {/* FINDING CARDS */}
          <div className="csi-findings-list">
            {findings.map((finding, index) => {
              const usedIds = findings
                .filter((_, i) => i !== index)
                .map((f) => String(f.item_id));

              return (
                <article className="csi-finding-card" key={index}>
                  <div className="csi-finding-header">
                    <div className="csi-finding-number">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="csi-finding-title">
                      <strong>Temuan abnormal #{index + 1}</strong>

                      <span>Lengkapi informasi kondisi abnormal.</span>
                    </div>

                    <button
                      type="button"
                      className="csi-delete"
                      onClick={() => removeFinding(index)}
                      title="Hapus temuan"
                      aria-label={`Hapus temuan ${index + 1}`}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <div className="csi-finding-body">
                    {/* ITEM */}
                    <div className="csi-field">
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
                            disabled={usedIds.includes(String(item.id))}
                          >
                            {item.item_code ? `${item.item_code} — ` : ""}
                            {item.item_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* DESCRIPTION */}
                    <div className="csi-field">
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

                    {/* PHOTO */}
                    <div className="csi-field">
                      <label>
                        <Camera size={16} />
                        Foto bukti *
                      </label>

                      <label className="csi-upload">
                        <ImagePlus size={25} />

                        <strong>
                          {finding.file
                            ? finding.file.name
                            : "Pilih atau ambil foto"}
                        </strong>

                        <span>JPG, PNG, WebP · Maksimal 5 MB</span>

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

                      {finding.file && (
                        <div className="csi-file-info">
                          <FileImage size={16} />

                          <span>{finding.file.name}</span>

                          <button
                            type="button"
                            onClick={() =>
                              updateFinding(index, {
                                file: null,
                              })
                            }
                            aria-label="Hapus foto"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* ADD FINDING */}
          <button
            type="button"
            className="csi-add-button"
            onClick={addFinding}
            disabled={items.length === 0}
          >
            <Plus size={18} />
            Tambah temuan abnormal
          </button>

          {items.length === 0 && (
            <div className="csi-info-note">
              <AlertTriangle size={16} />
              <span>
                Belum ada item checklist aktif. Anda tetap dapat mengirim
                inspeksi tanpa temuan abnormal.
              </span>
            </div>
          )}
        </section>

        {/* =====================================
            CATATAN UMUM
        ===================================== */}
        <section className="csi-panel">
          <div className="csi-field">
            <label>Catatan umum (opsional)</label>

            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan tambahan untuk inspeksi ini..."
            />
          </div>
        </section>

        {/* =====================================
            SUBMIT
        ===================================== */}
        <div className="csi-submit">
          <div className="csi-submit-info">
            <span>Pemeriksa</span>
            <strong>{profile?.full_name || "-"}</strong>
          </div>

          <button
            type="submit"
            className="csi-btn csi-btn-primary"
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 className="csi-spin" size={18} />
                Menyimpan...
              </>
            ) : (
              <>
                <ClipboardCheck size={18} />
                Kirim hasil inspeksi
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

// ==========================================
// RESPONSIVE CSS
// ==========================================
const styles = `
.csi-page {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px;
  color: #26352d;
  box-sizing: border-box;
}

.csi-page *,
.csi-loading * {
  box-sizing: border-box;
}

.csi-loading {
  min-height: 55vh;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #64746a;
}

.csi-spin {
  animation: csi-rotate 1s linear infinite;
}

@keyframes csi-rotate {
  to { transform: rotate(360deg); }
}

.csi-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  background: transparent;
  color: #52685a;
  padding: 8px 0;
  margin-bottom: 20px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.csi-back:hover {
  color: #167344;
}

.csi-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
  padding: 25px;
  border: 1px solid #e1ebe4;
  border-radius: 16px;
  background: linear-gradient(120deg, #f5faf6, #ffffff);
}

.csi-header-content {
  min-width: 0;
}

.csi-header-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  color: #718078;
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 9px;
}

.csi-code {
  color: #167344;
}

.csi-dot {
  color: #aab8ae;
}

.csi-header h1 {
  font-size: clamp(22px, 3vw, 29px);
  font-weight: 750;
  letter-spacing: -0.5px;
  margin: 0 0 8px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.csi-header p {
  color: #6c7c72;
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
}

.csi-active-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  background: #e7f5eb;
  color: #187443;
  border-radius: 30px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 700;
}

.csi-status-dot {
  width: 7px;
  height: 7px;
  background: #239b58;
  border-radius: 50%;
}

.csi-panel {
  background: #fff;
  border: 1px solid #e6ece7;
  border-radius: 15px;
  padding: 24px;
  margin-bottom: 18px;
  box-shadow: 0 3px 12px rgba(25, 55, 35, .035);
}

.csi-section-heading {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-bottom: 22px;
}

.csi-section-icon {
  width: 43px;
  height: 43px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: #eaf5ed;
  color: #197344;
}

.csi-warning-icon {
  background: #fff4e5;
  color: #bd7b1b;
}

.csi-eyebrow {
  display: block;
  color: #819087;
  font-size: 10px;
  letter-spacing: 1.2px;
  font-weight: 750;
  margin-bottom: 4px;
}

.csi-section-heading h2 {
  font-size: 18px;
  line-height: 1.3;
  margin: 0;
  font-weight: 750;
}

.csi-section-heading p {
  font-size: 12px;
  color: #78877e;
  margin: 5px 0 0;
}

.csi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 17px;
}

.csi-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.csi-field > label {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 650;
  color: #43544a;
}

.csi-field input:not([type="file"]),
.csi-field select,
.csi-field textarea {
  width: 100%;
  min-width: 0;
  border: 1px solid #dce5de;
  border-radius: 9px;
  background: #fff;
  color: #26352d;
  padding: 11px 12px;
  min-height: 45px;
  font-size: 14px;
  outline: none;
  font-family: inherit;
  transition: border-color .2s, box-shadow .2s;
}

.csi-field textarea {
  min-height: 90px;
  resize: vertical;
  line-height: 1.55;
}

.csi-field input:focus,
.csi-field select:focus,
.csi-field textarea:focus {
  border-color: #39966a;
  box-shadow: 0 0 0 3px rgba(57, 150, 106, .11);
}

.csi-field input:disabled {
  background: #f4f7f4;
  color: #6c7b71;
}

.csi-info-note {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-top: 17px;
  padding: 11px 13px;
  border-radius: 9px;
  background: #f5f8f5;
  color: #718077;
  font-size: 12px;
  line-height: 1.5;
}

.csi-info-note svg {
  flex-shrink: 0;
  margin-top: 1px;
}

.csi-findings-heading {
  justify-content: space-between;
  flex-wrap: wrap;
}

.csi-heading-left {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.csi-count {
  background: #fff4e5;
  color: #ad7119;
  border-radius: 30px;
  padding: 7px 12px;
  font-size: 12px;
  font-weight: 750;
  white-space: nowrap;
}

.csi-empty {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 20px;
  border: 1px dashed #cbded0;
  border-radius: 12px;
  background: #f7fbf7;
  margin-bottom: 17px;
}

.csi-empty-icon {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  color: #25834e;
  background: #e4f3e8;
}

.csi-empty strong {
  display: block;
  color: #286744;
  font-size: 14px;
  margin-bottom: 5px;
}

.csi-empty p {
  margin: 0;
  color: #728078;
  font-size: 12px;
  line-height: 1.6;
}

.csi-findings-list {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.csi-finding-card {
  border: 1px solid #e3eae4;
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}

.csi-finding-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: #f8faf8;
  border-bottom: 1px solid #e9efea;
}

.csi-finding-number {
  width: 35px;
  height: 35px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: #fff0dc;
  color: #aa701d;
  font-size: 13px;
  font-weight: 800;
  flex-shrink: 0;
}

.csi-finding-title {
  flex: 1;
  min-width: 0;
}

.csi-finding-title strong {
  display: block;
  font-size: 14px;
  margin-bottom: 3px;
}

.csi-finding-title span {
  display: block;
  color: #849087;
  font-size: 11px;
}

.csi-delete {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #f1dddd;
  border-radius: 9px;
  background: #fff;
  color: #ca5151;
  cursor: pointer;
  flex-shrink: 0;
}

.csi-delete:hover {
  background: #fff0f0;
}

.csi-finding-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 17px;
  padding: 18px;
}

.csi-finding-body > .csi-field:last-child {
  grid-column: 1 / -1;
}

.csi-upload {
  min-height: 110px;
  border: 1px dashed #b9cfc0;
  border-radius: 10px;
  background: #f8fbf8;
  display: flex !important;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 7px !important;
  padding: 15px;
  cursor: pointer;
  color: #39815a !important;
  text-align: center;
}

.csi-upload:hover {
  background: #eff7f0;
  border-color: #39966a;
}

.csi-upload strong {
  font-size: 13px;
  overflow-wrap: anywhere;
}

.csi-upload span {
  color: #849188;
  font-size: 11px;
  font-weight: 400;
}

.csi-upload input {
  display: none;
}

.csi-file-info {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #eff7f1;
  color: #36744c;
  border-radius: 8px;
  padding: 9px 11px;
  margin-top: 8px;
  font-size: 12px;
  min-width: 0;
}

.csi-file-info span {
  flex: 1;
  overflow-wrap: anywhere;
}

.csi-file-info button {
  border: 0;
  background: transparent;
  color: #9b5555;
  cursor: pointer;
  display: flex;
  padding: 4px;
}

.csi-add-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 46px;
  border: 1px dashed #9fc7aa;
  border-radius: 10px;
  background: #f7fbf7;
  color: #247748;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  margin-top: 16px;
  padding: 10px;
}

.csi-add-button:hover:not(:disabled) {
  background: #edf7ef;
  border-color: #4b9c69;
}

.csi-add-button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.csi-submit {
  position: sticky;
  bottom: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 16px 19px;
  border: 1px solid #e4ebe5;
  border-radius: 13px;
  background: rgba(255, 255, 255, .96);
  box-shadow: 0 -5px 20px rgba(30, 60, 40, .06);
  backdrop-filter: blur(10px);
  margin-top: 20px;
}

.csi-submit-info span,
.csi-submit-info strong {
  display: block;
}

.csi-submit-info span {
  font-size: 11px;
  color: #87938b;
  margin-bottom: 3px;
}

.csi-submit-info strong {
  font-size: 13px;
  color: #43544a;
}

.csi-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 45px;
  padding: 11px 19px;
  border: 0;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.csi-btn-primary {
  background: #197346;
  color: #fff;
}

.csi-btn-primary:hover:not(:disabled) {
  background: #125d37;
}

.csi-btn:disabled {
  opacity: .65;
  cursor: not-allowed;
}

.csi-btn-secondary {
  background: #edf3ee;
  color: #42634d;
}

.csi-btn-full {
  width: 100%;
  margin-top: 22px;
}

.csi-alert {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  border-radius: 10px;
  padding: 13px 15px;
  font-size: 13px;
  line-height: 1.5;
  margin-bottom: 18px;
}

.csi-alert-danger {
  color: #a63d3d;
  background: #fff1f0;
  border: 1px solid #f2d2cf;
}

.csi-alert > svg {
  flex-shrink: 0;
  margin-top: 1px;
}

.csi-alert button {
  margin-left: auto;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.csi-success {
  max-width: 480px;
  margin: 50px auto;
  padding: 30px;
  text-align: center;
  border: 1px solid #e1ebe4;
  border-radius: 17px;
  background: #fff;
  box-shadow: 0 8px 30px rgba(20, 60, 35, .06);
}

.csi-success-icon {
  width: 75px;
  height: 75px;
  margin: 0 auto 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e5f5e9;
  color: #20824c;
  border-radius: 50%;
}

.csi-success h1 {
  font-size: 23px;
  margin: 0 0 10px;
}

.csi-success > p {
  font-size: 13px;
  line-height: 1.6;
  color: #748078;
}

.csi-success-info {
  text-align: left;
  padding: 14px;
  border-radius: 10px;
  background: #f7faf7;
  margin-top: 20px;
}

.csi-success-info > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid #e6ede7;
  font-size: 12px;
}

.csi-success-info > div:last-child {
  border-bottom: 0;
}

.csi-success-info span {
  color: #7b897f;
}

.csi-success-info strong {
  text-align: right;
  overflow-wrap: anywhere;
}

.csi-text-success {
  color: #21804a;
}

@media (max-width: 768px) {
  .csi-page {
    padding: 16px;
  }

  .csi-header {
    padding: 19px;
    flex-direction: column;
    gap: 13px;
  }

  .csi-active-badge {
    align-self: flex-start;
  }

  .csi-grid {
    grid-template-columns: 1fr;
    gap: 15px;
  }

  .csi-panel {
    padding: 18px;
    border-radius: 12px;
  }

  .csi-finding-body {
    grid-template-columns: 1fr;
    padding: 15px;
  }

  .csi-finding-body > .csi-field:last-child {
    grid-column: auto;
  }

  .csi-submit {
    padding: 12px;
    gap: 10px;
  }

  .csi-submit-info {
    min-width: 0;
  }

  .csi-btn {
    padding: 11px 13px;
    font-size: 12px;
  }
}

@media (max-width: 480px) {
  .csi-page {
    padding: 12px;
  }

  .csi-back {
    margin-bottom: 13px;
  }

  .csi-header {
    padding: 16px;
    margin-bottom: 14px;
  }

  .csi-header h1 {
    font-size: 22px;
  }

  .csi-panel {
    padding: 15px;
    margin-bottom: 13px;
  }

  .csi-section-heading {
    gap: 10px;
    margin-bottom: 17px;
  }

  .csi-section-icon {
    width: 38px;
    height: 38px;
  }

  .csi-section-heading h2 {
    font-size: 16px;
  }

  .csi-findings-heading {
    align-items: flex-start;
  }

  .csi-count {
    padding: 6px 9px;
    font-size: 11px;
  }

  .csi-empty {
    padding: 14px;
    gap: 10px;
  }

  .csi-finding-header {
    padding: 12px;
    gap: 9px;
  }

  .csi-finding-title strong {
    font-size: 12px;
  }

  .csi-finding-title span {
    font-size: 10px;
  }

  .csi-finding-body {
    padding: 13px;
    gap: 14px;
  }

  .csi-submit {
    flex-direction: column;
    align-items: stretch;
    padding: 12px;
    margin: 15px -2px 0;
  }

  .csi-submit-info {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .csi-submit-info span {
    margin: 0;
  }

  .csi-submit .csi-btn {
    width: 100%;
    min-height: 48px;
  }

  .csi-success {
    margin: 20px auto;
    padding: 22px 17px;
  }

  .csi-success h1 {
    font-size: 21px;
  }
}
`;
