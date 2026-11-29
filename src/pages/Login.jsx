import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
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
      <style>{`
        /* =================================
           LOGIN PAGE - BASE
        ================================= */

        .login-page {
          min-height: 100vh;
          min-height: 100dvh;
          display: grid;
          grid-template-columns: 1.08fr 0.92fr;
          background: #f5f7f5;
          font-family: inherit;
          overflow: hidden;
        }

        /* =================================
           LEFT VISUAL PANEL
        ================================= */

        .login-visual {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 48px 7%;
          color: #fff;
          overflow: hidden;
          background:
            radial-gradient(
              circle at 85% 15%,
              rgba(91, 171, 119, .22),
              transparent 35%
            ),
            linear-gradient(
              145deg,
              #102f25 0%,
              #174b35 55%,
              #0e382b 100%
            );
        }

        .login-visual::before {
          content: "";
          position: absolute;
          width: 460px;
          height: 460px;
          border: 1px solid rgba(255,255,255,.07);
          border-radius: 50%;
          right: -170px;
          bottom: -150px;
          box-shadow:
            0 0 0 55px rgba(255,255,255,.025),
            0 0 0 110px rgba(255,255,255,.02);
        }

        .login-visual::after {
          content: "";
          position: absolute;
          width: 220px;
          height: 220px;
          border: 1px solid rgba(255,255,255,.06);
          border-radius: 50%;
          left: -110px;
          top: 30%;
        }

        .login-brand {
          display: flex;
          align-items: center;
          gap: 13px;
          position: relative;
          z-index: 1;
        }

        .login-brand strong {
          display: block;
          font-size: 17px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .login-brand span {
          display: block;
          margin-top: 3px;
          color: #b6d4c1;
          font-size: 12px;
          letter-spacing: .5px;
        }

        .brand-mark {
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border-radius: 13px;
          color: #fff;
          background: linear-gradient(145deg, #38865a, #216541);
          box-shadow: 0 5px 15px rgba(0,0,0,.12);
        }

        .brand-mark.large {
          width: 54px;
          height: 54px;
          border-radius: 16px;
          background: rgba(255,255,255,.12);
          border: 1px solid rgba(255,255,255,.15);
        }

        .visual-copy {
          position: relative;
          z-index: 1;
          max-width: 570px;
          margin-top: 30px;
          margin-bottom: 30px;
        }

        .eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: #378456;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .login-visual .eyebrow {
          color: #a5d8b7;
        }

        .visual-copy h1 {
          margin: 22px 0 18px;
          color: #fff;
          font-size: clamp(34px, 4.1vw, 54px);
          font-weight: 800;
          line-height: 1.16;
          letter-spacing: -1.8px;
        }

        .visual-copy h1 em {
          color: #9bd1aa;
          font-style: normal;
        }

        .visual-copy p {
          max-width: 440px;
          margin: 0;
          color: #c4d8ca;
          font-size: 14px;
          line-height: 1.9;
        }

        .visual-footer {
          position: relative;
          z-index: 1;
          color: #9dbbab;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 1.4px;
        }

        /* =================================
           RIGHT LOGIN PANEL
        ================================= */

        .login-panel {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 40px;
          background:
            radial-gradient(
              circle at 100% 0%,
              #e9f2eb,
              transparent 35%
            ),
            #f7f9f7;
        }

        .login-card {
          width: 100%;
          max-width: 420px;
          padding: 42px 38px;
          border: 1px solid #e9eee9;
          border-radius: 20px;
          background: #fff;
          box-shadow:
            0 15px 45px rgba(27, 64, 42, .07),
            0 2px 8px rgba(27, 64, 42, .025);
        }

        .mobile-brand {
          display: none;
        }

        .login-card h2 {
          margin: 10px 0 8px;
          color: #1c3428;
          font-size: 27px;
          font-weight: 800;
          letter-spacing: -.7px;
        }

        .login-card .muted {
          margin: 0 0 30px;
          color: #849188;
          font-size: 13px;
          line-height: 1.6;
        }

        .login-card label {
          display: block;
          margin: 19px 0 8px;
          color: #34483b;
          font-size: 12px;
          font-weight: 700;
        }

        /* =================================
           INPUT
        ================================= */

        .login-card .input-wrap {
          min-height: 49px;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 0 14px;
          border: 1px solid #e1e9e2;
          border-radius: 10px;
          background: #fafcfb;
          color: #8b9a8f;
          transition: .2s ease;
        }

        .login-card .input-wrap:focus-within {
          border-color: #39865a;
          background: #fff;
          box-shadow: 0 0 0 3px rgba(57,134,90,.09);
        }

        .login-card .input-wrap input {
          width: 100%;
          min-width: 0;
          height: 47px;
          padding: 0;
          border: none;
          outline: none;
          background: transparent;
          color: #24382b;
          font-family: inherit;
          font-size: 13px;
        }

        .login-card .input-wrap input::placeholder {
          color: #aab5ac;
        }

        .login-card .icon-button {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          padding: 5px;
          border: none;
          background: transparent;
          color: #8a9b8e;
          cursor: pointer;
        }

        .login-card .icon-button:hover {
          color: #287147;
        }

        /* =================================
           BUTTON
        ================================= */

        .login-card .primary-button {
          width: 100%;
          min-height: 49px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin-top: 27px;
          border: none;
          border-radius: 10px;
          background: linear-gradient(135deg, #267347, #195c36);
          color: #fff;
          font-family: inherit;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 5px 13px rgba(32, 107, 63, .17);
          transition: .2s ease;
        }

        .login-card .primary-button:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 18px rgba(32, 107, 63, .23);
        }

        .login-card .primary-button:disabled {
          opacity: .65;
          cursor: not-allowed;
        }

        /* =================================
           ERROR & FOOTER
        ================================= */

        .login-card .alert-error {
          margin: 0 0 20px;
          padding: 12px 14px;
          border: 1px solid #fecaca;
          border-radius: 9px;
          background: #fef2f2;
          color: #b91c1c;
          font-size: 12px;
          line-height: 1.6;
        }

        .login-note {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          margin-top: 25px;
          color: #9aa79d;
          font-size: 11px;
          text-align: center;
        }

        /* =================================
           TABLET
        ================================= */

        @media (max-width: 900px) {
          .login-page {
            grid-template-columns: .9fr 1.1fr;
          }

          .login-visual {
            padding: 38px 7%;
          }

          .login-panel {
            padding: 25px;
          }

          .login-card {
            padding: 35px 28px;
          }
        }

        /* =================================
           MOBILE
        ================================= */

        @media (max-width: 650px) {
          .login-page {
            min-height: 100vh;
            min-height: 100dvh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            padding: 0;
            background:
              radial-gradient(
                circle at 90% 5%,
                rgba(104, 173, 126, .23),
                transparent 35%
              ),
              linear-gradient(145deg, #123a2b, #1b593b);
          }

          .login-visual {
            display: none;
          }

          .login-panel {
            width: 100%;
            min-height: 100vh;
            min-height: 100dvh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 28px 20px;
            background: transparent;
          }

          .login-card {
            width: 100%;
            max-width: 430px;
            padding: 30px 24px 26px;
            border: 1px solid rgba(255,255,255,.6);
            border-radius: 20px;
            background: #fff;
            box-shadow: 0 20px 55px rgba(0,0,0,.19);
          }

          .mobile-brand {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 10px;
            margin-bottom: 27px;
          }

          .mobile-brand .brand-mark {
            width: 54px;
            height: 54px;
            border-radius: 16px;
          }

          .mobile-brand strong {
            color: #1b5334;
            font-size: 15px;
            font-weight: 800;
            letter-spacing: 1.5px;
          }

          .login-card > .eyebrow {
            display: flex;
            justify-content: center;
            font-size: 10px;
          }

          .login-card h2 {
            margin-top: 11px;
            font-size: 25px;
            text-align: center;
          }

          .login-card .muted {
            margin-bottom: 25px;
            font-size: 12px;
            text-align: center;
          }

          .login-card label {
            margin-top: 17px;
            font-size: 12px;
          }

          .login-card .input-wrap {
            min-height: 51px;
            border-radius: 11px;
          }

          .login-card .input-wrap input {
            height: 49px;
            font-size: 14px;
          }

          .login-card .primary-button {
            min-height: 51px;
            margin-top: 25px;
            border-radius: 11px;
          }

          .login-note {
            margin-top: 22px;
            font-size: 10px;
          }
        }

        /* =================================
           SMALL MOBILE
        ================================= */

        @media (max-width: 360px) {
          .login-panel {
            padding: 18px 14px;
          }

          .login-card {
            padding: 25px 19px 22px;
            border-radius: 17px;
          }

          .login-card h2 {
            font-size: 22px;
          }

          .mobile-brand {
            margin-bottom: 23px;
          }
        }

        /* =================================
           SHORT SCREEN
        ================================= */

        @media (max-width: 650px) and (max-height: 650px) {
          .login-panel {
            align-items: flex-start;
            padding-top: 18px;
            padding-bottom: 18px;
          }

          .mobile-brand {
            margin-bottom: 16px;
          }

          .login-card {
            padding-top: 21px;
            padding-bottom: 20px;
          }

          .login-card .muted {
            margin-bottom: 17px;
          }

          .login-card label {
            margin-top: 12px;
          }

          .login-card .primary-button {
            margin-top: 19px;
          }
        }
      `}</style>

      {/* DESKTOP VISUAL */}
      <div className="login-visual">
        <div className="login-brand">
          <div className="brand-mark large">
            <Activity size={27} />
          </div>

          <div>
            <strong>GREEN PLANT</strong>
            <span>Digital Inspection</span>
          </div>
        </div>

        <div className="visual-copy">
          <span className="eyebrow">SMART CHECKPOINT MONITORING</span>

          <h1>
            Inspeksi lebih cepat.
            <br />
            <em>Data lebih akurat.</em>
          </h1>

          <p>
            Platform digital untuk pencatatan, pemantauan, dan evaluasi inspeksi
            checkpoint Green Plant.
          </p>
        </div>

        <div className="visual-footer">
          GREEN PLANT OPERATIONS · DIGITAL INSPECTION
        </div>
      </div>

      {/* LOGIN FORM */}
      <div className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="mobile-brand">
            <div className="brand-mark">
              <Activity size={25} />
            </div>
            <strong>GREEN PLANT</strong>
          </div>

          <span className="eyebrow">SELAMAT DATANG</span>

          <h2>Masuk ke akun Anda</h2>

          <p className="muted">Gunakan akun yang diberikan administrator.</p>

          {error && <div className="alert-error">{error}</div>}

          <label>Email</label>

          <div className="input-wrap">
            <Mail size={18} />

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="namecode@inalum.id"
              required
              autoComplete="username"
            />
          </div>

          <label>Password</label>

          <div className="input-wrap">
            <LockKeyhole size={18} />

            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              required
              autoComplete="current-password"
            />

            <button
              type="button"
              className="icon-button"
              onClick={() => setShow(!show)}
              aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <button
            className="primary-button login-submit"
            type="submit"
            disabled={busy}
          >
            {busy ? (
              <>Memproses...</>
            ) : (
              <>
                Masuk ke Sistem
                <ArrowRight size={17} />
              </>
            )}
          </button>

          <div className="login-note">
            <ShieldCheck size={14} />
            Akses terbatas untuk pengguna terdaftar.
          </div>
        </form>
      </div>
    </div>
  );
}
