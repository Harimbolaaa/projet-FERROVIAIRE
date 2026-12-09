import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import ThemeSwitch from "../components/ThemeSwitch";
import {
  PackageIcon,
  HistoryIcon,
  BarChartIcon,
  LogoutIcon,
  UserIcon,
} from "../components/Icons";

export default function MarchandiseLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const doLogout = async () => {
    const ok = toast
      ? await toast.confirmer({
          titre: "Déconnexion",
          message: "Voulez-vous fermer votre session marchandises ?",
          ouiLabel: "Oui, déconnecter",
          nonLabel: "Non",
          type: "warning",
        })
      : true;
    if (!ok) return;
    logout();
    toast?.info("Session fermée avec succès.", { titre: "Déconnexion" });
    navigate("/");
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <div className="sidebar-logo-chip"><img src="/logo-fce.png" alt="Logo Gare FCE" /></div>
            <h2>Gare FCE</h2>
          </div>
          <ThemeSwitch />
        </div>
        <div className="sidebar-user">
          <UserIcon size={14} />
          <span>{user?.nom} (Marchandises)</span>
        </div>
        <NavLink to="/marchandise" end><PackageIcon size={16} /> Ajout</NavLink>
        <NavLink to="/marchandise/historique"><HistoryIcon size={16} /> Historique</NavLink>
        <NavLink to="/marchandise/bilan"><BarChartIcon size={16} /> Bilan</NavLink>
        <div style={{ marginTop: "auto" }}>
          <button className="btn danger" onClick={doLogout} style={{ width: "100%" }}>
            <LogoutIcon size={16} /> Déconnexion
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}