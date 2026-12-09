import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import ThemeSwitch from "../components/ThemeSwitch";
import {
  BarChartIcon,
  FileTextIcon,
  CalendarIcon,
  ClockIcon,
  UsersIcon,
  PackageIcon,
  SettingsIcon,
  MessageCircleIcon,
  ShieldIcon,
  LogoutIcon,
} from "../components/Icons";

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const realtime = useStaffRealtime();
  const { badges } = realtime;
  const doLogout = async () => {
    const ok = toast
      ? await toast.confirmer({
          titre: "Déconnexion",
          message: "Voulez-vous fermer votre session administrateur ?",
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
          <ShieldIcon size={14} />
          <span>{user?.nom} (Admin)</span>
        </div>
        <NavLink to="/admin/bilan"><BarChartIcon size={16} /> Bilan voyageurs</NavLink>
        <NavLink to="/admin" end><FileTextIcon size={16} /> Statistiques Voyageurs</NavLink>
        <NavLink to="/admin/reservations">
          <CalendarIcon size={16} />
          <span>Réservations</span>
          {badges.nouvelles_reservations > 0 && (
            <span className="nav-badge" title={`${badges.nouvelles_reservations} réservation(s) en attente à traiter`}>
              {badges.nouvelles_reservations > 99 ? "99+" : badges.nouvelles_reservations}
            </span>
          )}
        </NavLink>
        <NavLink to="/admin/messages">
          <MessageCircleIcon size={16} />
          <span>Messages</span>
          {badges.messages_non_lus > 0 && (
            <span className="nav-badge" title={`${badges.messages_non_lus} message(s) non lu(s)`}>
              {badges.messages_non_lus > 99 ? "99+" : badges.messages_non_lus}
            </span>
          )}
        </NavLink>
        <NavLink to="/admin/departs"><ClockIcon size={16} /> Départs & Capacité</NavLink>
        <NavLink to="/admin/clients"><UsersIcon size={16} /> Clients</NavLink>
        <NavLink to="/admin/statistiques-marchandises"><PackageIcon size={16} /> Statistiques Marchandises</NavLink>
        <NavLink to="/admin/marchandises"><BarChartIcon size={16} /> Bilan Marchandises</NavLink>
        <NavLink to="/admin/parametres"><SettingsIcon size={16} /> Paramètres Voyageurs</NavLink>
        <NavLink to="/admin/parametre-marchandise"><SettingsIcon size={16} /> Paramètres Marchandises</NavLink>
        <NavLink to="/admin/utilisateurs"><UsersIcon size={16} /> Utilisateurs</NavLink>
        <div style={{ marginTop: "auto" }}>
          <button className="btn danger" onClick={doLogout} style={{ width: "100%" }}>
            <LogoutIcon size={16} /> Déconnexion
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet context={realtime} />
      </main>
    </div>
  );
}
