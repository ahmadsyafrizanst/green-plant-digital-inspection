import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ProtectedRoute({ roles }) {
  const { session, profile, loading } = useAuth();
  if (loading) return <div className="loading-screen">Memeriksa sesi...</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (!profile || !profile.is_active) return <div className="access-denied">Akun belum aktif atau profil belum tersedia. Hubungi administrator.</div>;
  if (roles && !roles.includes(profile.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
