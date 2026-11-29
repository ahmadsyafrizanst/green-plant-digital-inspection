import { useState } from "react";
import { Camera, QrCode } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function ScanPage() {
  const [token, setToken] = useState("");
  const navigate = useNavigate();

  function openCheckpoint(e) {
    e.preventDefault();
    const clean = token.trim();
    if (clean) navigate(`/scan/${encodeURIComponent(clean)}`);
  }

  return <div className="scan-page">
    <div className="page-heading"><div><span className="eyebrow">OPERATOR</span><h1>Scan Checkpoint</h1><p>Pindai QR Code pada titik inspeksi untuk membuka form pemeriksaan.</p></div></div>
    <div className="scan-card">
      <div className="scan-illustration"><QrCode size={58}/><span><Camera size={17}/> QR CHECKPOINT</span></div>
      <h2>Mulai inspeksi</h2>
      <p>Modul kamera QR akan diaktifkan pada tahap berikutnya. Untuk pengujian awal, masukkan token QR checkpoint secara manual.</p>
      <form onSubmit={openCheckpoint}>
        <label>Token QR Code</label>
        <input value={token} onChange={e=>setToken(e.target.value)} placeholder="Masukkan token checkpoint" required/>
        <button className="primary-button">Buka Checkpoint</button>
      </form>
      <small>Gunakan hanya QR Code resmi yang dipasang pada checkpoint.</small>
    </div>
  </div>;
}
