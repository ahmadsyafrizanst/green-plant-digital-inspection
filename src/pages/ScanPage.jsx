import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Keyboard, QrCode } from "lucide-react";
import CameraScanner from "../components/CameraScanner";

function tokenFromValue(value) {
  const raw = value.trim();
  try {
    const url = new URL(raw);
    const match = url.pathname.match(/\/scan\/([^/]+)/);
    return match?.[1] || raw;
  } catch { return raw; }
}
export default function ScanPage() {
  const [manual, setManual] = useState("");
  const navigate = useNavigate();
  const go = value => {
    const token = tokenFromValue(value || "");
    if (token) navigate(`/scan/${encodeURIComponent(token)}`);
  };
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">INSPEKSI LAPANGAN</span><h1>Scan Checkpoint</h1><p>Pindai QR pada titik inspeksi untuk memulai pemeriksaan.</p></div></div>
    <div className="scan-layout">
      <CameraScanner onScan={go}/>
      <section className="panel manual-panel">
        <div className="panel-heading"><div><span className="eyebrow">ALTERNATIF</span><h2><Keyboard size={18}/> Input kode manual</h2></div></div>
        <form onSubmit={e=>{e.preventDefault();go(manual);}} className="stack-form">
          <label>Kode / URL QR</label><input value={manual} onChange={e=>setManual(e.target.value)} placeholder="Masukkan token checkpoint"/>
          <button className="btn-primary" disabled={!manual.trim()}>Buka checkpoint <ArrowRight size={16}/></button>
        </form>
        <div className="info-box"><QrCode size={18}/><span>Operator harus login terlebih dahulu. Sistem mencatat identitas dari akun login, bukan dari input manual.</span></div>
      </section>
    </div>
  </div>;
}
