import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate("/");
    } catch (err) {
      setError(err.message || "Login gagal. Periksa email dan password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-visual">
        <div className="login-brand"><div className="brand-mark large"><Activity size={27}/></div><div><strong>GREEN PLANT</strong><span>Digital Inspection</span></div></div>
        <div className="visual-copy">
          <span className="eyebrow">SMART CHECKPOINT MONITORING</span>
          <h1>Inspeksi lebih cepat.<br/><em>Data lebih akurat.</em></h1>
          <p>Platform digital untuk pencatatan, pemantauan, dan evaluasi inspeksi checkpoint Green Plant.</p>
        </div>
        <div className="visual-footer">GREEN PLANT OPERATIONS · DIGITAL INSPECTION</div>
      </div>
      <div className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="mobile-brand"><div className="brand-mark"><Activity size={22}/></div><strong>GREEN PLANT</strong></div>
          <span className="eyebrow">SELAMAT DATANG</span>
          <h2>Masuk ke akun Anda</h2>
          <p className="muted">Gunakan akun yang diberikan administrator.</p>
          {error && <div className="alert-error">{error}</div>}
          <label>Email</label>
          <div className="input-wrap"><Mail size={18}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@perusahaan.com" required autoComplete="username"/></div>
          <label>Password</label>
          <div className="input-wrap"><LockKeyhole size={18}/><input type={show ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Masukkan password" required autoComplete="current-password"/><button type="button" className="icon-button" onClick={()=>setShow(!show)} aria-label="Tampilkan password">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
          <button className="primary-button login-submit" disabled={busy}>{busy ? "Memproses..." : "Login"}</button>
          <div className="login-note"><LockKeyhole size={14}/> Akses terbatas untuk pengguna terdaftar.</div>
        </form>
      </div>
    </div>
  );
}
