import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileImage,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { submitInspection } from "../lib/inspection";

/* =========================================================
   KONFIGURASI
========================================================= */

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

/* =========================================================
   WAKTU WIB
========================================================= */

function getWIBParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const result = {};

  parts.forEach((part) => {
    if (part.type !== "literal") {
      result[part.type] = Number(part.value);
    }
  });

  return result;
}

function formatWIB(date) {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).format(date) + " WIB"
  );
}

/* =========================================================
   PENENTUAN SHIFT BERDASARKAN WAKTU SCAN
========================================================= */

function getShiftCodeByTime(date) {
  const time = getWIBParts(date);
  const totalMinutes = time.hour * 60 + time.minute;

  if (totalMinutes < 450) {
    return "1";
  }

  if (totalMinutes < 960) {
    return "2";
  }

  return "3";
}

function findShiftByCode(shifts, code) {
  return shifts.find(
    (shift) =>
      String(shift.shift_code).trim().toUpperCase() ===
      String(code).toUpperCase(),
  );
}

/* =========================================================
   KOMPONEN UTAMA
========================================================= */

export default function CheckpointScan() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  /*
   * Waktu scan ditangkap saat komponen pertama kali dibuka.
   * Tidak berubah walaupun operator mengisi form lebih lama.
   */
  const [scannedAt] = useState(() => new Date());

  const automaticShiftCode = useMemo(
    () => getShiftCodeByTime(scannedAt),
    [scannedAt],
  );

  /* DATA */
  const [checkpoint, setCheckpoint] = useState(null);
  const [items, setItems] = useState([]);
  const [teams, setTeams] = useState([]);
  const [shifts, setShifts] = useState([]);

  /* FORM */
  const [teamId, setTeamId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [findings, setFindings] = useState([]);
  const [note, setNote] = useState("");

  /* STATUS */
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const selectedShift = useMemo(
    () => shifts.find((shift) => String(shift.id) === String(shiftId)),
    [shifts, shiftId],
  );

  /* =========================================================
     LOAD DATA CHECKPOINT
  ========================================================= */

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      try {
        setLoading(true);
        setError("");

        if (!token) {
          throw new Error("QR checkpoint tidak valid.");
        }

        /* CHECKPOINT */
        const { data: checkpointData, error: checkpointError } = await supabase
          .from("checkpoints")
          .select(
            `
              id,
              area_id,
              checkpoint_code,
              checkpoint_name,
              qr_token,
              instruction,
              is_active,
              inspection_areas (
                id,
                area_name
              )
            `,
          )
          .eq("qr_token", token)
          .eq("is_active", true)
          .single();

        if (checkpointError) throw checkpointError;

        /* CHECKLIST AKTIF */
        const { data: itemData, error: itemError } = await supabase
          .from("inspection_items")
          .select(
            `
              id,
              checkpoint_id,
              item_code,
              item_name,
              sort_order,
              is_required,
              is_active
            `,
          )
          .eq("checkpoint_id", checkpointData.id)
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (itemError) throw itemError;

        /* TEAM AKTIF */
        const { data: teamData, error: teamError } = await supabase
          .from("teams")
          .select("id, team_code, team_name, is_active")
          .eq("is_active", true)
          .order("team_code");

        if (teamError) throw teamError;

        /* SHIFT AKTIF */
        const { data: shiftData, error: shiftError } = await supabase
          .from("shifts")
          .select(
            `
              id,
              shift_code,
              shift_name,
              start_time,
              end_time,
              is_active
            `,
          )
          .eq("is_active", true)
          .order("shift_code");

        if (shiftError) throw shiftError;

        if (!mounted) return;

        setCheckpoint(checkpointData);
        setItems(itemData || []);
        setTeams(teamData || []);
        setShifts(shiftData || []);

        /*
         * SHIFT OTOMATIS
         * Menggunakan waktu saat QR dibuka,
         * bukan waktu saat tombol submit ditekan.
         */
        const detectedShift = findShiftByCode(
          shiftData || [],
          automaticShiftCode,
        );

        if (!detectedShift) {
          throw new Error(
            `Shift ${automaticShiftCode} tidak ditemukan. ` +
              "Periksa data shift_code pada tabel shifts.",
          );
        }

        setShiftId(String(detectedShift.id));
      } catch (err) {
        console.error("Load checkpoint error:", err);

        if (mounted) {
          setError(err.message || "Gagal memuat data inspeksi.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadData();

    return () => {
      mounted = false;
    };
  }, [token, automaticShiftCode]);

  /* =========================================================
     FINDINGS
  ========================================================= */

  function addFinding() {
    setFindings((previous) => [
      ...previous,
      {
        item_id: "",
        note: "",
        file: null,
      },
    ]);
  }

  function updateFinding(index, field, value) {
    setFindings((previous) =>
      previous.map((finding, i) =>
        i === index ? { ...finding, [field]: value } : finding,
      ),
    );
  }

  function removeFinding(index) {
    setFindings((previous) => previous.filter((_, i) => i !== index));
  }

  function handlePhoto(index, file) {
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setError("Foto harus berformat JPG, PNG, atau WebP.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Ukuran foto maksimal 5 MB.");
      return;
    }

    setError("");
    updateFinding(index, "file", file);
  }

  /* =========================================================
     VALIDASI
  ========================================================= */

  function validateFindings() {
    const usedItems = new Set();

    for (let i = 0; i < findings.length; i++) {
      const finding = findings[i];

      if (!finding.item_id) {
        return `Temuan ke-${i + 1}: pilih item pemeriksaan.`;
      }

      if (!finding.note.trim()) {
        return `Temuan ke-${i + 1}: deskripsi wajib diisi.`;
      }

      if (!finding.file) {
        return `Temuan ke-${i + 1}: foto bukti wajib diunggah.`;
      }

      if (usedItems.has(String(finding.item_id))) {
        return "Item pemeriksaan yang sama tidak boleh dipilih lebih dari satu kali.";
      }

      usedItems.add(String(finding.item_id));
    }

    return "";
  }

  /* =========================================================
     SUBMIT INSPECTION
  ========================================================= */

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setError("");

    if (!checkpoint) {
      setError("Data checkpoint tidak ditemukan.");
      return;
    }

    if (!user) {
      setError("Sesi login tidak ditemukan. Silakan login kembali.");
      return;
    }

    if (!teamId) {
      setError("Silakan pilih team terlebih dahulu.");
      return;
    }

    if (!shiftId || !selectedShift) {
      setError("Shift otomatis belum berhasil ditentukan.");
      return;
    }

    const validationError = validateFindings();

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setSaving(true);

      const validFindings = findings.map((finding) => ({
        item_id: Number(finding.item_id),
        note: finding.note.trim(),
        file: finding.file,
      }));

      await submitInspection({
        checkpointId: checkpoint.id,
        teamId: Number(teamId),
        shiftId: Number(shiftId),
        note: note.trim(),
        findings: validFindings,
      });

      setDone(true);
    } catch (err) {
      console.error("Submit inspection error:", err);
      setError(err.message || "Gagal menyimpan inspeksi.");
    } finally {
      setSaving(false);
    }
  }

  /* =========================================================
     LOADING
  ========================================================= */

  if (loading) {
    return (
      <div className="csi-loading">
        <Loader2 className="csi-spin" size={32} />
        <p>Memuat data checkpoint...</p>
      </div>
    );
  }

  /* =========================================================
     ERROR CHECKPOINT
  ========================================================= */

  if (error && !checkpoint) {
    return (
      <div className="csi-page">
        <div className="csi-alert csi-alert-danger">
          <AlertTriangle size={20} />
          <span>{error}</span>
        </div>

        <button
          type="button"
          className="csi-button csi-button-secondary"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={17} />
          Kembali
        </button>
      </div>
    );
  }

  /* =========================================================
     SUCCESS
  ========================================================= */

  /* =========================================================
   SUCCESS
========================================================= */

  if (done) {
    return (
      <div className="csi-page csi-success-page">
        <style>{styles}</style>

        <div className="csi-success-container">
          {/* SUCCESS HEADER */}
          <div className="csi-success-top">
            <div className="csi-success-icon">
              <CheckCircle2 size={38} strokeWidth={2.2} />
            </div>

            <span className="csi-success-badge">INSPEKSI TERSIMPAN</span>

            <h2>Inspeksi Berhasil Disimpan!</h2>

            <p>
              Data inspeksi checkpoint telah berhasil direkam ke dalam sistem
              Green Plant Digital Inspection.
            </p>
          </div>

          {/* SUMMARY */}
          <div className="csi-success-summary">
            <div className="csi-success-summary-heading">
              <ClipboardCheck size={19} />
              <div>
                <strong>Ringkasan Inspeksi</strong>
                <span>Informasi inspeksi yang baru saja disimpan</span>
              </div>
            </div>

            <div className="csi-success-info">
              <div className="csi-success-item">
                <span>CHECKPOINT</span>
                <strong>{checkpoint?.checkpoint_name || "-"}</strong>
                <small>{checkpoint?.checkpoint_code || "-"}</small>
              </div>

              <div className="csi-success-item">
                <span>AREA</span>
                <strong>
                  {checkpoint?.inspection_areas?.area_name || "-"}
                </strong>
              </div>

              <div className="csi-success-item">
                <span>SHIFT</span>
                <strong>{selectedShift?.shift_name || "-"}</strong>
                <small>
                  {selectedShift
                    ? `${selectedShift.start_time?.slice(0, 5)} - ${selectedShift.end_time?.slice(0, 5)}`
                    : "-"}
                </small>
              </div>

              <div className="csi-success-item">
                <span>TIM</span>
                <strong>
                  {teams.find((team) => String(team.id) === String(teamId))
                    ?.team_name || "-"}
                </strong>
              </div>
            </div>
          </div>

          {/* RESULT */}
          <div className="csi-success-result">
            <div className="csi-result-icon">
              {findings.length === 0 ? (
                <CheckCircle2 size={23} />
              ) : (
                <AlertTriangle size={23} />
              )}
            </div>

            <div className="csi-result-content">
              <span>HASIL PEMERIKSAAN</span>

              <strong>
                {findings.length === 0
                  ? "Tidak ditemukan kondisi abnormal"
                  : `${findings.length} Temuan Abnormal`}
              </strong>

              <p>
                {findings.length === 0
                  ? "Checkpoint dinyatakan tanpa temuan abnormal berdasarkan hasil inspeksi."
                  : "Temuan abnormal beserta deskripsi dan foto bukti telah direkam."}
              </p>
            </div>

            <div className="csi-result-count">
              <strong>{findings.length}</strong>
              <span>Temuan</span>
            </div>
          </div>

          {/* FOOTER */}
          <div className="csi-success-footer">
            <div className="csi-success-footer-note">
              <CheckCircle2 size={16} />
              Data inspeksi berhasil disimpan.
            </div>

            <div className="csi-success-actions">
              <button
                type="button"
                className="csi-button csi-button-secondary"
                onClick={() => navigate("/scan")}
              >
                <ArrowLeft size={17} />
                Kembali ke Scan
              </button>

              <button
                type="button"
                className="csi-button csi-button-primary"
                onClick={() => navigate("/history")}
              >
                <ClipboardCheck size={17} />
                Lihat Riwayat Inspeksi
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================
     MAIN UI
  ========================================================= */

  return (
    <div className="csi-page">
      <style>{styles}</style>

      <div className="csi-container">
        {/* HEADER */}
        <div className="csi-header">
          <button
            type="button"
            className="csi-back"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={18} />
          </button>

          <div>
            <div className="csi-eyebrow">GREEN PLANT DIGITAL INSPECTION</div>

            <h1>Inspeksi Checkpoint</h1>
            <p>Catat kondisi abnormal yang ditemukan.</p>
          </div>
        </div>

        {/* CHECKPOINT INFORMATION */}
        <section className="csi-card">
          <div className="csi-section-heading">
            <ClipboardCheck size={20} />
            <h2>Informasi Checkpoint</h2>
          </div>

          <div className="csi-checkpoint">
            <div>
              <span>Kode Checkpoint</span>
              <strong>{checkpoint?.checkpoint_code}</strong>
            </div>

            <div>
              <span>Nama Checkpoint</span>
              <strong>{checkpoint?.checkpoint_name}</strong>
            </div>

            <div>
              <span>Area</span>
              <strong>{checkpoint?.inspection_areas?.area_name || "-"}</strong>
            </div>
          </div>

          {checkpoint?.instruction && (
            <div className="csi-instruction">
              <strong>Instruksi:</strong>
              <p>{checkpoint.instruction}</p>
            </div>
          )}
        </section>

        {/* FORM */}
        <form onSubmit={handleSubmit}>
          {/* OPERATOR & SHIFT */}
          <section className="csi-card">
            <div className="csi-section-heading">
              <ClipboardCheck size={20} />
              <h2>Informasi Inspeksi</h2>
            </div>

            <div className="csi-form-grid">
              <div className="csi-field">
                <label>Operator</label>
                <input
                  type="text"
                  value={
                    user?.user_metadata?.full_name || user?.email || "Operator"
                  }
                  readOnly
                />
              </div>

              <div className="csi-field">
                <label>
                  Team <span>*</span>
                </label>

                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  required
                >
                  <option value="">Pilih Team</option>

                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.team_code} - {team.team_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* SHIFT OTOMATIS */}
              <div className="csi-field">
                <label>Shift Otomatis</label>

                <input
                  type="text"
                  value={
                    selectedShift
                      ? `${selectedShift.shift_name} (${selectedShift.start_time?.slice(0, 5)} - ${selectedShift.end_time?.slice(0, 5)})`
                      : "Shift belum terdeteksi"
                  }
                  readOnly
                  className="csi-auto-input"
                />

                <small>
                  <CheckCircle2 size={13} />
                  Ditentukan otomatis berdasarkan waktu scan.
                </small>
              </div>

              <div className="csi-field">
                <label>Waktu Scan</label>

                <input type="text" value={formatWIB(scannedAt)} readOnly />
              </div>
            </div>
          </section>

          {/* ABNORMAL FINDINGS */}
          <section className="csi-card">
            <div className="csi-findings-header">
              <div className="csi-section-heading">
                <AlertTriangle size={20} />
                <h2>Temuan Abnormal</h2>
              </div>

              <span className="csi-count">{findings.length} temuan</span>
            </div>

            <div className="csi-info">
              <AlertTriangle size={17} />
              <p>
                Isi bagian ini hanya jika ditemukan kondisi abnormal. Jika tidak
                ada temuan, langsung simpan inspeksi tanpa menambahkan temuan.
              </p>
            </div>

            {findings.length === 0 && (
              <div className="csi-empty">
                <CheckCircle2 size={30} />
                <strong>Belum ada temuan abnormal</strong>
                <p>
                  Jika kondisi checkpoint normal, Anda tidak perlu menambahkan
                  temuan.
                </p>
              </div>
            )}

            <div className="csi-findings-list">
              {findings.map((finding, index) => (
                <div className="csi-finding-card" key={index}>
                  <div className="csi-finding-title">
                    <div>
                      <span className="csi-finding-number">{index + 1}</span>
                      <strong>Temuan Abnormal</strong>
                    </div>

                    <button
                      type="button"
                      className="csi-remove"
                      onClick={() => removeFinding(index)}
                      title="Hapus temuan"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <div className="csi-field">
                    <label>
                      Item Pemeriksaan <span>*</span>
                    </label>

                    <select
                      value={finding.item_id}
                      onChange={(e) =>
                        updateFinding(index, "item_id", e.target.value)
                      }
                      required
                    >
                      <option value="">Pilih item abnormal</option>

                      {items.map((item) => {
                        const alreadyUsed = findings.some(
                          (other, otherIndex) =>
                            otherIndex !== index &&
                            String(other.item_id) === String(item.id),
                        );

                        return (
                          <option
                            key={item.id}
                            value={item.id}
                            disabled={alreadyUsed}
                          >
                            {item.item_code ? `${item.item_code} - ` : ""}
                            {item.item_name}
                            {alreadyUsed ? " (Sudah dipilih)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="csi-field">
                    <label>
                      Deskripsi Abnormal <span>*</span>
                    </label>

                    <textarea
                      rows={3}
                      placeholder="Jelaskan kondisi abnormal yang ditemukan..."
                      value={finding.note}
                      onChange={(e) =>
                        updateFinding(index, "note", e.target.value)
                      }
                      required
                    />
                  </div>

                  <div className="csi-field">
                    <label>
                      Foto Bukti <span>*</span>
                    </label>

                    <label className="csi-upload">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        capture="environment"
                        onChange={(e) =>
                          handlePhoto(index, e.target.files?.[0])
                        }
                      />

                      {finding.file ? (
                        <>
                          <FileImage size={22} />
                          <div>
                            <strong>{finding.file.name}</strong>
                            <small>
                              {(finding.file.size / 1024 / 1024).toFixed(2)} MB
                            </small>
                          </div>
                          <CheckCircle2 className="csi-upload-check" />
                        </>
                      ) : (
                        <>
                          <ImagePlus size={24} />
                          <div>
                            <strong>Ambil atau pilih foto</strong>
                            <small>JPG, PNG, WebP · Maksimal 5 MB</small>
                          </div>
                          <Camera className="csi-upload-camera" />
                        </>
                      )}
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="csi-button csi-button-add"
              onClick={addFinding}
              disabled={saving}
            >
              <Plus size={18} />
              Tambah Temuan Abnormal
            </button>

            {items.length === 0 && (
              <p className="csi-muted">
                Belum ada item pemeriksaan aktif pada checkpoint ini. Inspeksi
                tanpa temuan tetap dapat disimpan.
              </p>
            )}
          </section>

          {/* CATATAN */}
          <section className="csi-card">
            <div className="csi-section-heading">
              <ClipboardCheck size={20} />
              <h2>Catatan Inspeksi</h2>
            </div>

            <div className="csi-field">
              <label>Catatan Tambahan (Opsional)</label>

              <textarea
                rows={3}
                placeholder="Tambahkan catatan umum jika diperlukan..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </section>

          {/* ERROR */}
          {error && (
            <div className="csi-alert csi-alert-danger">
              <AlertTriangle size={18} />
              <span>{error}</span>
              <button type="button" onClick={() => setError("")}>
                <X size={17} />
              </button>
            </div>
          )}

          {/* SUBMIT */}
          <div className="csi-submit-bar">
            <div className="csi-submit-info">
              <strong>{findings.length} temuan abnormal</strong>
              <small>
                {findings.length === 0
                  ? "Inspeksi tanpa temuan"
                  : "Pastikan semua foto dan deskripsi terisi"}
              </small>
            </div>

            <button
              type="submit"
              className="csi-button csi-button-primary"
              disabled={saving || !selectedShift}
            >
              {saving ? (
                <>
                  <Loader2 size={18} className="csi-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  Simpan Inspeksi
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================
   STYLE
========================================================= */

const styles = `
.csi-page {
  min-height: 100vh;
  padding: 24px;
  background: #f4f6f5;
  color: #26352e;
}

.csi-container {
  max-width: 1000px;
  margin: 0 auto;
}

.csi-loading {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 12px;
  color: #52645a;
}

.csi-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 24px;
}

.csi-header h1 {
  margin: 4px 0;
  font-size: 27px;
  font-weight: 750;
  color: #203b2d;
}

.csi-header p {
  margin: 0;
  color: #77847c;
  font-size: 14px;
}

.csi-eyebrow {
  font-size: 10px;
  letter-spacing: 1.5px;
  font-weight: 800;
  color: #43815d;
}

.csi-back {
  width: 42px;
  height: 42px;
  border: 1px solid #dce5df;
  background: white;
  border-radius: 12px;
  color: #315b42;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.csi-card {
  background: #fff;
  border: 1px solid #e5ebe7;
  border-radius: 16px;
  padding: 22px;
  margin-bottom: 18px;
  box-shadow: 0 3px 12px rgba(30, 60, 42, .035);
}

.csi-section-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
  color: #39734f;
}

.csi-section-heading h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 750;
  color: #294435;
}

.csi-checkpoint {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.csi-checkpoint div,
.csi-success-info div {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.csi-checkpoint span,
.csi-success-info span {
  font-size: 12px;
  color: #87938b;
}

.csi-checkpoint strong,
.csi-success-info strong {
  font-size: 14px;
  color: #30483a;
}

.csi-instruction {
  margin-top: 20px;
  padding: 14px;
  border-radius: 10px;
  background: #f3f8f4;
  font-size: 13px;
}

.csi-instruction p {
  margin: 5px 0 0;
  color: #627269;
}

.csi-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.csi-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.csi-field label {
  font-size: 13px;
  font-weight: 700;
  color: #42564a;
}

.csi-field label span {
  color: #d64d4d;
}

.csi-field input:not([type="file"]),
.csi-field select,
.csi-field textarea {
  width: 100%;
  min-height: 44px;
  border: 1px solid #dce5df;
  border-radius: 9px;
  padding: 10px 12px;
  background: #fff;
  color: #304238;
  outline: none;
  font: inherit;
  font-size: 13px;
  box-sizing: border-box;
}

.csi-field textarea {
  resize: vertical;
  min-height: 85px;
}

.csi-field input:focus,
.csi-field select:focus,
.csi-field textarea:focus {
  border-color: #55946b;
  box-shadow: 0 0 0 3px rgba(65, 132, 85, .1);
}

.csi-field input[readonly] {
  background: #f5f8f6;
  color: #52665a;
}

.csi-field small {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #43815d;
}

.csi-auto-input {
  border-color: #b8d9c1 !important;
  background: #f0f8f2 !important;
  font-weight: 700 !important;
}

.csi-info {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px;
  border-radius: 10px;
  background: #fff8e9;
  color: #a16c16;
  margin-bottom: 18px;
}

.csi-info p {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
}

.csi-findings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.csi-findings-header .csi-section-heading {
  margin-bottom: 18px;
}

.csi-count {
  font-size: 12px;
  color: #54715d;
  background: #eef6ef;
  padding: 6px 10px;
  border-radius: 20px;
  font-weight: 700;
}

.csi-empty {
  border: 1px dashed #cbdacf;
  border-radius: 12px;
  padding: 28px 16px;
  text-align: center;
  color: #4c805d;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
}

.csi-empty strong {
  font-size: 14px;
}

.csi-empty p {
  margin: 0;
  font-size: 12px;
  color: #849189;
}

.csi-finding-card {
  border: 1px solid #e4eae5;
  border-radius: 12px;
  padding: 18px;
  margin-bottom: 14px;
  background: #fcfdfc;
}

.csi-finding-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}

.csi-finding-title > div {
  display: flex;
  align-items: center;
  gap: 10px;
}

.csi-finding-title strong {
  font-size: 14px;
  color: #354b3d;
}

.csi-finding-number {
  width: 27px;
  height: 27px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  background: #e9f3eb;
  color: #39734f;
  font-size: 12px;
  font-weight: 800;
}

.csi-remove {
  border: 0;
  background: #fff0ef;
  color: #c94e4e;
  border-radius: 8px;
  width: 34px;
  height: 34px;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.csi-upload {
  min-height: 75px;
  padding: 14px;
  border: 1px dashed #b9cbbd;
  border-radius: 10px;
  background: #f8fbf8;
  display: flex !important;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  color: #4a805a !important;
}

.csi-upload input {
  display: none;
}

.csi-upload div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.csi-upload strong {
  font-size: 12px;
  overflow-wrap: anywhere;
}

.csi-upload small {
  color: #85928a;
}

.csi-upload-check {
  color: #39945a;
}

.csi-upload-camera {
  color: #7c9483;
}

.csi-button {
  min-height: 43px;
  padding: 10px 16px;
  border-radius: 9px;
  border: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: .2s;
}

.csi-button:disabled {
  opacity: .55;
  cursor: not-allowed;
}

.csi-button-add {
  width: 100%;
  border: 1px dashed #8eb79a;
  color: #39734f;
  background: #f3f9f4;
}

.csi-button-add:hover:not(:disabled) {
  background: #eaf5ec;
}

.csi-button-primary {
  color: #fff;
  background: #34764b;
}

.csi-button-primary:hover:not(:disabled) {
  background: #28623d;
}

.csi-button-secondary {
  color: #3f634b;
  background: #edf4ef;
}

.csi-muted {
  font-size: 12px;
  color: #8b968f;
  margin-top: 12px;
}

.csi-submit-bar {
  position: sticky;
  bottom: 12px;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  padding: 15px 18px;
  border: 1px solid #dfe9e1;
  border-radius: 14px;
  background: rgba(255,255,255,.97);
  box-shadow: 0 5px 25px rgba(30, 60, 42, .1);
  backdrop-filter: blur(10px);
}

.csi-submit-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.csi-submit-info strong {
  font-size: 13px;
  color: #34513e;
}

.csi-submit-info small {
  font-size: 11px;
  color: #87938b;
}

.csi-alert {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px;
  border-radius: 10px;
  margin: 15px 0;
  font-size: 13px;
}

.csi-alert-danger {
  background: #fff0ef;
  border: 1px solid #f4d0cd;
  color: #b8423d;
}

.csi-alert button {
  margin-left: auto;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}


/* =========================================================
   SUCCESS PAGE - GREEN PLANT
========================================================= */

.csi-success-page {
  min-height: 70vh;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 45px;
}

.csi-success-container {
  width: 100%;
  max-width: 680px;
  margin: 0 auto;
  background: #ffffff;
  border: 1px solid #e5ece7;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 12px 40px rgba(25, 65, 42, 0.07);
}

/* HEADER */

.csi-success-top {
  text-align: center;
  padding: 38px 30px 32px;
  background:
    radial-gradient(
      circle at 50% 0%,
      rgba(91, 166, 111, 0.12),
      transparent 65%
    ),
    #ffffff;
}

.csi-success-icon {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 0 auto 17px;
  color: #27834b;
  background: #e9f6ed;
  border: 7px solid #f3faf5;
  box-shadow: 0 4px 15px rgba(44, 128, 72, 0.09);
}

.csi-success-badge {
  display: inline-block;
  padding: 6px 12px;
  border-radius: 20px;
  background: #edf7ef;
  color: #287344;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
  margin-bottom: 12px;
}

.csi-success-top h2 {
  color: #234432;
  font-size: 23px;
  font-weight: 800;
  margin: 0 0 9px;
  letter-spacing: -0.4px;
}

.csi-success-top p {
  max-width: 430px;
  margin: 0 auto;
  color: #829087;
  font-size: 13px;
  line-height: 1.7;
}

/* SUMMARY */

.csi-success-summary {
  margin: 0 25px;
  padding: 20px;
  border: 1px solid #e7eee9;
  border-radius: 13px;
  background: #ffffff;
}

.csi-success-summary-heading {
  display: flex;
  align-items: center;
  gap: 11px;
  padding-bottom: 16px;
  border-bottom: 1px solid #edf1ee;
  color: #34764b;
}

.csi-success-summary-heading > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.csi-success-summary-heading strong {
  color: #304b3a;
  font-size: 14px;
  font-weight: 750;
}

.csi-success-summary-heading span {
  color: #8a968e;
  font-size: 11px;
}

.csi-success-info {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 25px;
  padding-top: 19px;
  text-align: left;
}

.csi-success-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.csi-success-item span {
  color: #94a097;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.8px;
}

.csi-success-item strong {
  color: #344d3d;
  font-size: 13px;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.csi-success-item small {
  color: #8b978f;
  font-size: 11px;
}

/* RESULT */

.csi-success-result {
  display: flex;
  align-items: center;
  gap: 13px;
  margin: 18px 25px 0;
  padding: 16px;
  border: 1px solid #dceee0;
  border-radius: 12px;
  background: #f4faf5;
}

.csi-result-icon {
  width: 43px;
  height: 43px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 11px;
  background: #e3f2e7;
  color: #32804b;
}

.csi-result-content {
  flex: 1;
  min-width: 0;
}

.csi-result-content > span {
  display: block;
  color: #75917c;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
  margin-bottom: 5px;
}

.csi-result-content strong {
  display: block;
  color: #28643d;
  font-size: 13px;
  font-weight: 750;
}

.csi-result-content p {
  margin: 4px 0 0;
  color: #849188;
  font-size: 11px;
  line-height: 1.5;
}

.csi-result-count {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 55px;
  padding-left: 13px;
  border-left: 1px solid #dce9de;
}

.csi-result-count strong {
  color: #287344;
  font-size: 23px;
  line-height: 1.1;
}

.csi-result-count span {
  color: #819087;
  font-size: 10px;
  margin-top: 3px;
}

/* FOOTER */

.csi-success-footer {
  margin-top: 25px;
  padding: 18px 25px 23px;
  border-top: 1px solid #edf1ee;
}

.csi-success-footer-note {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #7d8e82;
  font-size: 11px;
  margin-bottom: 17px;
}

.csi-success-footer-note svg {
  color: #37834f;
}

.csi-success-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.csi-success-actions .csi-button {
  min-height: 43px;
}

/* RESPONSIVE */

@media (max-width: 600px) {
  .csi-success-page {
    padding: 20px 12px;
    min-height: auto;
  }

  .csi-success-container {
    border-radius: 15px;
  }

  .csi-success-top {
    padding: 30px 18px 25px;
  }

  .csi-success-top h2 {
    font-size: 20px;
  }

  .csi-success-summary {
    margin: 0 13px;
    padding: 16px;
  }

  .csi-success-info {
    gap: 17px 12px;
  }

  .csi-success-result {
    margin: 14px 13px 0;
    padding: 13px;
  }

  .csi-success-footer {
    padding: 17px 13px;
  }

  .csi-success-actions {
    flex-direction: column-reverse;
  }

  .csi-success-actions .csi-button {
    width: 100%;
  }
}

@media (max-width: 360px) {
  .csi-success-info {
    grid-template-columns: 1fr;
  }

  .csi-result-count {
    min-width: 45px;
  }
}


.csi-spin {
  animation: csi-rotate 1s linear infinite;
}

@keyframes csi-rotate {
  to { transform: rotate(360deg); }
}

@media (max-width: 768px) {
  .csi-page {
    padding: 16px 12px;
  }

  .csi-card {
    padding: 17px;
    border-radius: 13px;
  }

  .csi-header h1 {
    font-size: 22px;
  }

  .csi-form-grid {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .csi-submit-bar {
    bottom: 8px;
    padding: 12px;
  }

  .csi-submit-info small {
    max-width: 150px;
  }

  .csi-submit-bar .csi-button {
    padding: 10px 12px;
    font-size: 12px;
  }
}

@media (max-width: 480px) {
  .csi-checkpoint {
    grid-template-columns: 1fr;
    gap: 13px;
  }

  .csi-success {
    margin: 30px auto;
    padding: 24px 17px;
  }

  .csi-success-info {
    grid-template-columns: 1fr;
  }

  .csi-submit-info {
    max-width: 45%;
  }

  .csi-submit-bar .csi-button {
    flex: 1;
  }
}
`;
