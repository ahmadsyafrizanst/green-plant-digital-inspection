import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AppShell from "./components/AppShell";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ScanPage from "./pages/ScanPage";
import CheckpointScan from "./pages/CheckpointScan";
import Placeholder from "./pages/Placeholder";
import { isSupabaseConfigured } from "./lib/supabase";

function SetupNotice() {
  return <div className="setup-notice"><div className="brand-mark"><span>GP</span></div><h1>Konfigurasi Supabase belum selesai</h1><p>Buat file <code>.env</code> dari <code>.env.example</code>, lalu isi Supabase Project URL dan anon key.</p></div>;
}

function RoleGate({ roles, children }) {
  const { profile, loading } = useAuth();
  if (loading) return <div className="loading-screen">Memuat...</div>;
  if (!profile || !profile.is_active) return <div className="access-denied">Akun tidak aktif. Hubungi administrator.</div>;
  if (!roles.includes(profile.role)) return <Navigate to="/" replace />;
  return children;
}

function LandingPage() {
  const { profile } = useAuth();
  if (profile?.role === "operator") return <Navigate to="/scan" replace />;
  return <Dashboard />;
}

function ApplicationRoutes() {
  return <Routes>
    <Route path="/login" element={<Login/>}/>
    <Route element={<ProtectedRoute/>}>
      <Route element={<AppShell/>}>
        <Route path="/" element={<LandingPage/>}/>
        <Route path="/scan" element={<ScanPage/>}/>
        <Route path="/scan/:token" element={<CheckpointScan/>}/>
        <Route path="/history" element={<Placeholder title="Riwayat Inspeksi" description="Telusuri hasil inspeksi berdasarkan tanggal, checkpoint, operator, shift, dan tim."/>}/>
        <Route path="/checkpoints" element={<RoleGate roles={["admin","supervisor"]}><Placeholder title="Manajemen Checkpoint" description="Kelola area, titik inspeksi, parameter checklist, dan QR Code." /></RoleGate>}/>
        <Route path="/users" element={<RoleGate roles={["admin"]}><Placeholder title="Manajemen Pengguna" description="Kelola akun operator, supervisor, dan administrator." /></RoleGate>}/>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>;
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupNotice />;
  return <AuthProvider><ApplicationRoutes/></AuthProvider>;
}
