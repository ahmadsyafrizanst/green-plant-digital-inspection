import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff } from "lucide-react";

export default function CameraScanner({ onScan }) {
  const scannerRef = useRef(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setError("");
    try {
      const scanner = new Html5Qrcode("gp-qr-reader");
      scannerRef.current = scanner;
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 240, height: 240 } },
        text => { stop(); onScan(text); }, () => {});
      setRunning(true);
    } catch (e) {
      setError("Kamera tidak dapat dibuka. Izinkan akses kamera dan pastikan aplikasi menggunakan HTTPS.");
    }
  }
  async function stop() {
    const s = scannerRef.current;
    if (s) {
      try { if (s.isScanning) await s.stop(); await s.clear(); } catch {}
      scannerRef.current = null;
    }
    setRunning(false);
  }
  useEffect(() => () => { const s = scannerRef.current; if (s?.isScanning) s.stop().catch(()=>{}); }, []);
  return <section className="panel scanner-panel">
    <div className="panel-heading"><div><span className="eyebrow">QR SCANNER</span><h2>Pindai checkpoint</h2></div>
      {!running ? <button className="btn-primary" onClick={start}><Camera size={17}/> Aktifkan Kamera</button> :
      <button className="btn-secondary" onClick={stop}><CameraOff size={17}/> Matikan</button>}
    </div>
    <div id="gp-qr-reader" className="qr-reader"/>
    {error && <p className="form-error">{error}</p>}
    <p className="muted small">Arahkan kamera belakang HP ke QR Code checkpoint. Akses kamera membutuhkan HTTPS.</p>
  </section>;
}
