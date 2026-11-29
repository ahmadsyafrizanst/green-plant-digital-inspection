import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AppShell from "./components/AppShell";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ScanPage from "./pages/ScanPage";
import CheckpointScan from "./pages/CheckpointScan";
import Management from "./pages/Management";
import Checkpoints from "./pages/Checkpoints";
import Users from "./pages/Users";
import History from "./pages/History";
import Profile from "./pages/Profile";
import { isSupabaseConfigured } from "./lib/supabase";

function SetupNotice() {
  return (
    <div className="setup-notice">
      <div className="brand-mark">GP</div>
      <h1>Konfigurasi Supabase belum selesai</h1>
      <p>
        Buat file <code>.env</code> dari <code>.env.example</code>, lalu isi
        Project URL dan publishable/anon key.
      </p>
    </div>
  );
}
function RoleGate({ roles, children }) {
  const { profile, loading } = useAuth();
  if (loading) return <div className="loading-screen">Memuat...</div>;
  if (!profile || !profile.is_active)
    return (
      <div className="access-denied">
        Akun tidak aktif. Hubungi administrator.
      </div>
    );
  return roles.includes(profile.role) ? children : <Navigate to="/" replace />;
}
function Landing() {
  const { profile } = useAuth();
  return profile?.role === "operator" ? (
    <Navigate to="/scan" replace />
  ) : (
    <Dashboard />
  );
}
export default function App() {
  if (!isSupabaseConfigured) return <SetupNotice />;
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Landing />} />
            <Route path="/scan" element={<ScanPage />} />
            <Route path="/scan/:token" element={<CheckpointScan />} />
            <Route path="/history" element={<History />} />
            <Route
              path="/teams"
              element={
                <RoleGate roles={["admin", "supervisor"]}>
                  <Management kind="teams" />
                </RoleGate>
              }
            />
            <Route
              path="/shifts"
              element={
                <RoleGate roles={["admin", "supervisor"]}>
                  <Management kind="shifts" />
                </RoleGate>
              }
            />
            <Route
              path="/areas"
              element={
                <RoleGate roles={["admin", "supervisor"]}>
                  <Management kind="areas" />
                </RoleGate>
              }
            />
            <Route
              path="/checkpoints"
              element={
                <RoleGate roles={["admin", "supervisor"]}>
                  <Checkpoints />
                </RoleGate>
              }
            />
            <Route
              path="/users"
              element={
                <RoleGate roles={["admin"]}>
                  <Users />
                </RoleGate>
              }
            />
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
