import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import ThemeSwitch from "../components/ThemeSwitch";

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const doLogout = () => { logout(); navigate("/"); };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>Gare FCE</h2>
          <ThemeSwitch />
        </div>
        <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 8 }}>{user?.nom} (Admin)</span>
        <NavLink to="/admin/bilan">Bilan voyageurs</NavLink>
        <NavLink to="/admin" end>Statistiques Voyageurs</NavLink>
        <NavLink to="/admin/statistiques-marchandises">Statistiques Marchandises</NavLink>
        <NavLink to="/admin/marchandises">Bilan Marchandises</NavLink>
        <NavLink to="/admin/parametres">Paramètres Voyageurs</NavLink>
        <NavLink to="/admin/parametre-marchandise">Paramètres Marchandises</NavLink>
        <NavLink to="/admin/utilisateurs">Utilisateurs</NavLink>
        <div style={{ marginTop: "auto" }}>
          <button className="btn danger" onClick={doLogout} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <LogoutIcon /> Déconnexion
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
