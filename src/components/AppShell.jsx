import { NavLink, Outlet, useNavigate } from "react-router-dom";

import {
  Activity,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  QrCode,
  Users,
  UsersRound,
  Clock3,
  MapPin,
  ChevronRight,
  UserRound,
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";

export default function AppShell() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  async function logout() {
    try {
      await signOut();
      navigate("/login");
    } catch (error) {
      console.error("Gagal logout:", error);
    }
  }

  const links = [
    {
      to: "/",
      label: "Dashboard",
      icon: LayoutDashboard,
      roles: ["admin", "supervisor"],
    },
    {
      to: "/scan",
      label: "Scan Checkpoint",
      icon: QrCode,
      roles: ["admin", "supervisor", "operator"],
    },
    {
      to: "/history",
      label: "Riwayat & Laporan",
      icon: ClipboardCheck,
      roles: ["admin", "supervisor", "operator"],
    },
    {
      to: "/checkpoints",
      label: "Checkpoint & QR",
      icon: Activity,
      roles: ["admin", "supervisor"],
    },
    {
      to: "/teams",
      label: "Manajemen Tim",
      icon: UsersRound,
      roles: ["admin", "supervisor"],
    },
    {
      to: "/shifts",
      label: "Manajemen Shift",
      icon: Clock3,
      roles: ["admin", "supervisor"],
    },
    {
      to: "/areas",
      label: "Manajemen Area",
      icon: MapPin,
      roles: ["admin", "supervisor"],
    },
    {
      to: "/users",
      label: "Manajemen Pengguna",
      icon: Users,
      roles: ["admin"],
    },
    {
      to: "/profile",
      label: "Profil Saya",
      icon: UserRound,
      roles: ["admin", "supervisor", "operator"],
    },
  ];

  const initials = (profile?.full_name || "U").trim().charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      <style>{`
        /* ==============================
           MOBILE LOGOUT
        ============================== */

        .topbar-mobile-actions {
          display: none;
        }

        .mobile-logout-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 13px;
          border: 1px solid #fee2e2;
          border-radius: 9px;
          background: #fff;
          color: #dc2626;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all .2s ease;
          white-space: nowrap;
        }

        .mobile-logout-button:hover {
          background: #fef2f2;
          border-color: #fecaca;
        }

        .mobile-logout-button:active {
          transform: scale(.97);
        }

        @media (max-width: 768px) {
          .topbar-mobile-actions {
            display: flex;
            align-items: center;
            margin-left: auto;
            flex-shrink: 0;
          }

          .topbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
          }

          .topbar-status {
            display: none !important;
          }

          .sidebar-bottom .logout-button {
            display: none;
          }
        }

        @media (max-width: 380px) {
          .mobile-logout-button {
            padding: 8px 10px;
            font-size: 12px;
          }

          .mobile-logout-button svg {
            width: 16px;
            height: 16px;
          }
        }
      `}</style>

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={22} />
          </div>

          <div>
            <strong>GREEN PLANT</strong>
            <span>Digital Inspection</span>
          </div>
        </div>

        <div className="nav-caption">MENU UTAMA</div>

        <nav>
          {links
            .filter((x) => x.roles.includes(profile?.role))
            .map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
              >
                <Icon size={18} />
                <span>{label}</span>

                {to === "/scan" && (
                  <ChevronRight className="nav-arrow" size={14} />
                )}
              </NavLink>
            ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `user-mini ${isActive ? "user-mini-active" : ""}`
            }
            style={{
              color: "inherit",
              textDecoration: "none",
            }}
          >
            <div
              className="avatar"
              style={{
                overflow: "hidden",
                flexShrink: 0,
                padding: 0,
              }}
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Avatar"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                initials
              )}
            </div>

            <div className="user-mini-info">
              <strong>{profile?.full_name || "Pengguna"}</strong>
              <span>{profile?.role || "—"}</span>
            </div>
          </NavLink>

          <button className="logout-button" onClick={logout}>
            <LogOut size={17} />
            Keluar
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-kicker">GREEN PLANT OPERATIONS</span>
            <strong>Inspection Management</strong>
          </div>

          <div className="topbar-status">
            <span className="online-dot" />
            Sistem aktif
          </div>

          <div className="topbar-mobile-actions">
            <button
              type="button"
              className="mobile-logout-button"
              onClick={logout}
              title="Keluar"
            >
              <LogOut size={18} />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
