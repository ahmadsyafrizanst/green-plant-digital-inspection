import { useEffect, useState } from "react";
import {
  UserRound,
  Camera,
  Save,
  LockKeyhole,
  Eye,
  EyeOff,
  ShieldCheck,
  Mail,
  BadgeCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function getInitials(name) {
  return (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function getOldAvatarPath(url, userId) {
  if (!url) return null;

  const marker = "/storage/v1/object/public/user-avatars/";

  const position = url.indexOf(marker);

  if (position === -1) return null;

  const encodedPath = url.slice(position + marker.length).split("?")[0];

  let path;

  try {
    path = decodeURIComponent(encodedPath);
  } catch {
    return null;
  }

  return path.startsWith(`${userId}/`) ? path : null;
}

export default function Profile() {
  const { user, profile, updateProfile, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(profile?.avatar_url || "");

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || "");
    setPreview(profile?.avatar_url || "");
  }, [profile?.full_name, profile?.avatar_url]);

  useEffect(() => {
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function handleFileChange(e) {
    const selected = e.target.files?.[0];

    if (!selected) return;

    setError("");
    setProfileMessage("");

    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError("Format foto harus JPG, PNG, atau WebP.");
      e.target.value = "";
      return;
    }

    if (selected.size > MAX_AVATAR_SIZE) {
      setError("Ukuran foto maksimal 2 MB.");
      e.target.value = "";
      return;
    }

    setFile(selected);
  }

  async function saveProfile(e) {
    e.preventDefault();

    setSavingProfile(true);
    setError("");
    setProfileMessage("");

    let uploadedPath = null;

    try {
      if (!fullName.trim()) {
        throw new Error("Nama lengkap wajib diisi.");
      }

      let avatarUrl = profile?.avatar_url || null;

      // Upload avatar baru jika dipilih.
      if (file) {
        const extension =
          file.type === "image/png"
            ? "png"
            : file.type === "image/webp"
              ? "webp"
              : "jpg";

        uploadedPath = `${user.id}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("user-avatars")
          .upload(uploadedPath, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from("user-avatars")
          .getPublicUrl(uploadedPath);

        avatarUrl = data.publicUrl;
      }

      await updateProfile({
        full_name: fullName,
        ...(file ? { avatar_url: avatarUrl } : {}),
      });

      // Hapus avatar lama setelah profil berhasil diperbarui.
      if (file) {
        const oldPath = getOldAvatarPath(profile?.avatar_url, user.id);

        if (oldPath && oldPath !== uploadedPath) {
          const { error: deleteError } = await supabase.storage
            .from("user-avatars")
            .remove([oldPath]);

          if (deleteError) {
            console.warn("Avatar lama belum terhapus:", deleteError.message);
          }
        }
      }

      setFile(null);
      await refreshProfile();

      setProfileMessage("Profil berhasil diperbarui.");
    } catch (err) {
      console.error("Gagal memperbarui profil:", err);

      // Bersihkan file baru jika update profil gagal.
      if (uploadedPath) {
        await supabase.storage.from("user-avatars").remove([uploadedPath]);
      }

      setError(err.message || "Gagal memperbarui profil.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();

    setSavingPassword(true);
    setPasswordMessage("");
    setError("");

    try {
      if (!currentPassword || !newPassword || !confirmPassword) {
        throw new Error("Semua kolom password wajib diisi.");
      }

      if (newPassword.length < 8) {
        throw new Error("Password baru minimal 8 karakter.");
      }

      if (newPassword !== confirmPassword) {
        throw new Error("Konfirmasi password tidak cocok.");
      }

      if (newPassword === currentPassword) {
        throw new Error("Password baru harus berbeda dari password lama.");
      }

      // Verifikasi password lama.
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (verifyError) {
        throw new Error("Password saat ini tidak benar.");
      }

      // Perbarui password.
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setPasswordMessage("Password berhasil diperbarui.");
    } catch (err) {
      console.error("Gagal mengubah password:", err);
      setError(err.message || "Gagal mengubah password.");
    } finally {
      setSavingPassword(false);
    }
  }

  const roleLabel = {
    admin: "Administrator",
    supervisor: "Supervisor",
    operator: "Operator",
  };

  return (
    <div className="page profile-page">
      <style>{`
        .profile-page {
          max-width: 1100px;
          margin: 0 auto;
          padding-bottom: 35px;
        }

        .profile-page .profile-heading {
          margin-bottom: 25px;
        }

        .profile-page .profile-heading h1 {
          font-size: 25px;
          font-weight: 750;
          margin: 5px 0;
          color: #173b2b;
        }

        .profile-page .profile-heading p {
          color: #758279;
          margin: 0;
          font-size: 13px;
        }

        .profile-page .profile-eyebrow {
          font-size: 10px;
          letter-spacing: 1.5px;
          color: #23804e;
          font-weight: 800;
        }

        .profile-page .profile-layout {
          display: grid;
          grid-template-columns: 310px minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }

        .profile-page .profile-card,
        .profile-page .profile-panel {
          background: #fff;
          border: 1px solid #e7eee9;
          border-radius: 16px;
          box-shadow: 0 5px 20px rgba(20, 60, 38, .035);
        }

        .profile-page .profile-card {
          padding: 25px 20px;
          text-align: center;
        }

        .profile-page .profile-photo {
          width: 112px;
          height: 112px;
          border-radius: 50%;
          overflow: hidden;
          background: #e5f2e9;
          border: 4px solid #f0f7f2;
          margin: 0 auto 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #17643b;
          font-size: 32px;
          font-weight: 800;
        }

        .profile-page .profile-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .profile-page .photo-button {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          border: 1px solid #dce9df;
          border-radius: 8px;
          background: #f6faf7;
          color: #17643b;
          padding: 8px 13px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .profile-page .photo-hint {
          font-size: 10px;
          color: #89958d;
          margin-top: 9px;
        }

        .profile-page .profile-name {
          font-size: 17px;
          font-weight: 750;
          color: #243b2d;
          margin-bottom: 4px;
          word-break: break-word;
        }

        .profile-page .profile-email {
          color: #849087;
          font-size: 12px;
          word-break: break-word;
        }

        .profile-page .profile-role {
          display: inline-block;
          margin-top: 13px;
          padding: 5px 12px;
          background: #eaf5ed;
          color: #237346;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 750;
        }

        .profile-page .profile-meta {
          margin-top: 22px;
          padding-top: 17px;
          border-top: 1px solid #edf1ee;
          text-align: left;
        }

        .profile-page .meta-row {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          padding: 8px 0;
          font-size: 12px;
        }

        .profile-page .meta-row span:first-child {
          color: #849087;
        }

        .profile-page .meta-row strong {
          color: #35483a;
          text-align: right;
          word-break: break-word;
        }

        .profile-page .profile-content {
          display: grid;
          gap: 18px;
        }

        .profile-page .profile-panel {
          padding: 23px;
        }

        .profile-page .panel-title {
          display: flex;
          align-items: center;
          gap: 11px;
          padding-bottom: 17px;
          border-bottom: 1px solid #edf1ee;
          margin-bottom: 20px;
        }

        .profile-page .panel-icon {
          width: 37px;
          height: 37px;
          border-radius: 10px;
          background: #eaf5ed;
          color: #247345;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .profile-page .panel-title h2 {
          font-size: 15px;
          margin: 0 0 3px;
          color: #253d2e;
          font-weight: 750;
        }

        .profile-page .panel-title p {
          font-size: 11px;
          color: #87938a;
          margin: 0;
        }

        .profile-page .profile-field {
          margin-bottom: 16px;
        }

        .profile-page .profile-field label {
          display: block;
          font-size: 12px;
          font-weight: 700;
          color: #46584b;
          margin-bottom: 7px;
        }

        .profile-page .profile-field input {
          width: 100%;
          height: 43px;
          border: 1px solid #dfe8e1;
          border-radius: 9px;
          padding: 0 12px;
          outline: none;
          font-size: 13px;
          color: #34463a;
          background: #fff;
          box-sizing: border-box;
        }

        .profile-page .profile-field input:focus {
          border-color: #4c9a68;
          box-shadow: 0 0 0 3px rgba(64, 143, 91, .09);
        }

        .profile-page .profile-field input:disabled {
          background: #f4f7f5;
          color: #89958d;
          cursor: not-allowed;
        }

        .profile-page .password-wrap {
          position: relative;
        }

        .profile-page .password-wrap input {
          padding-right: 43px;
        }

        .profile-page .password-toggle {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          background: transparent;
          border: 0;
          color: #839087;
          cursor: pointer;
          display: flex;
        }

        .profile-page .profile-submit {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #17633c;
          color: white;
          border: 0;
          border-radius: 9px;
          padding: 11px 17px;
          font-size: 12px;
          font-weight: 750;
          cursor: pointer;
        }

        .profile-page .profile-submit:hover {
          background: #124c2e;
        }

        .profile-page .profile-submit:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .profile-page .profile-alert {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          padding: 11px 13px;
          border-radius: 9px;
          font-size: 12px;
          margin-bottom: 16px;
        }

        .profile-page .profile-alert.success {
          color: #216b3c;
          background: #edf8f0;
          border: 1px solid #d5edda;
        }

        .profile-page .profile-alert.error {
          color: #a23b3b;
          background: #fff1f1;
          border: 1px solid #f3dada;
        }

        .profile-page .profile-note {
          font-size: 11px;
          color: #87938a;
          margin-top: 13px;
          line-height: 1.6;
        }

        @media (max-width: 800px) {
          .profile-page .profile-layout {
            grid-template-columns: 1fr;
          }

          .profile-page .profile-card {
            padding: 22px;
          }
        }

        @media (max-width: 480px) {
          .profile-page .profile-panel {
            padding: 17px;
          }

          .profile-page .profile-heading h1 {
            font-size: 22px;
          }

          .profile-page .profile-submit {
            width: 100%;
          }
        }
      `}</style>

      <div className="profile-heading">
        <span className="profile-eyebrow">PENGATURAN AKUN</span>
        <h1>Profil Saya</h1>
        <p>Kelola informasi pribadi dan keamanan akun Anda.</p>
      </div>

      {error && (
        <div className="profile-alert error">
          <AlertCircle size={17} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            style={{
              marginLeft: "auto",
              border: 0,
              background: "none",
              cursor: "pointer",
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="profile-layout">
        {/* SIDEBAR PROFIL */}
        <section className="profile-card">
          <div className="profile-photo">
            {preview ? (
              <img src={preview} alt="Foto profil" />
            ) : (
              getInitials(profile?.full_name)
            )}
          </div>

          <label className="photo-button">
            <Camera size={15} />
            Ganti foto
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              hidden
            />
          </label>

          <div className="photo-hint">JPG, PNG, WebP. Maksimal 2 MB.</div>

          <div style={{ marginTop: 20 }}>
            <div className="profile-name">
              {profile?.full_name || "Pengguna"}
            </div>
            <div className="profile-email">{user?.email}</div>
            <span className="profile-role">
              {roleLabel[profile?.role] || profile?.role || "Pengguna"}
            </span>
          </div>

          <div className="profile-meta">
            <div className="meta-row">
              <span>No. Pegawai</span>
              <strong>{profile?.employee_no || "—"}</strong>
            </div>
            <div className="meta-row">
              <span>Status akun</span>
              <strong
                style={{ color: profile?.is_active ? "#23834b" : "#bb4444" }}
              >
                {profile?.is_active ? "Aktif" : "Nonaktif"}
              </strong>
            </div>
            <div className="meta-row">
              <span>Hak akses</span>
              <strong>{roleLabel[profile?.role] || "—"}</strong>
            </div>
          </div>
        </section>

        <div className="profile-content">
          {/* INFORMASI PRIBADI */}
          <section className="profile-panel">
            <div className="panel-title">
              <div className="panel-icon">
                <UserRound size={19} />
              </div>
              <div>
                <h2>Informasi Pribadi</h2>
                <p>Perbarui informasi profil Anda.</p>
              </div>
            </div>

            {profileMessage && (
              <div className="profile-alert success">
                <CheckCircle2 size={17} />
                {profileMessage}
              </div>
            )}

            <form onSubmit={saveProfile}>
              <div className="profile-field">
                <label>Nama lengkap</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  required
                  maxLength={100}
                />
              </div>

              <div className="profile-field">
                <label>Email</label>
                <input type="email" value={user?.email || ""} disabled />
              </div>

              <div className="profile-field">
                <label>Nomor pegawai</label>
                <input
                  type="text"
                  value={profile?.employee_no || ""}
                  disabled
                />
              </div>

              <button
                className="profile-submit"
                type="submit"
                disabled={savingProfile}
              >
                {savingProfile ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                {savingProfile ? "Menyimpan..." : "Simpan perubahan"}
              </button>
            </form>
          </section>

          {/* KEAMANAN AKUN */}
          <section className="profile-panel">
            <div className="panel-title">
              <div className="panel-icon">
                <LockKeyhole size={19} />
              </div>
              <div>
                <h2>Keamanan Akun</h2>
                <p>Perbarui password untuk menjaga keamanan akun.</p>
              </div>
            </div>

            {passwordMessage && (
              <div className="profile-alert success">
                <CheckCircle2 size={17} />
                {passwordMessage}
              </div>
            )}

            <form onSubmit={changePassword}>
              <div className="profile-field">
                <label>Password saat ini</label>
                <div className="password-wrap">
                  <input
                    type={showCurrent ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowCurrent(!showCurrent)}
                  >
                    {showCurrent ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="profile-field">
                <label>Password baru</label>
                <div className="password-wrap">
                  <input
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowNew(!showNew)}
                  >
                    {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="profile-field">
                <label>Konfirmasi password baru</label>
                <div className="password-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm(!showConfirm)}
                  >
                    {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button
                className="profile-submit"
                type="submit"
                disabled={savingPassword}
              >
                {savingPassword ? (
                  <Loader2 size={16} />
                ) : (
                  <ShieldCheck size={16} />
                )}
                {savingPassword ? "Memperbarui..." : "Perbarui password"}
              </button>

              <p className="profile-note">
                Password baru harus minimal 8 karakter. Password saat ini akan
                diverifikasi sebelum perubahan dilakukan.
              </p>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
