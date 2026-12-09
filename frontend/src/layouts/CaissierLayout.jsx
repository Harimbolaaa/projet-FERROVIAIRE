import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import ThemeSwitch from "../components/ThemeSwitch";
import {
  TicketIcon,
  CalendarIcon,
  UsersIcon,
  HistoryIcon,
  BarChartIcon,
  SettingsIcon,
  MessageCircleIcon,
  LogoutIcon,
  UserIcon,
} from "../components/Icons";

export default function CaissierLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const realtime = useStaffRealtime();
  const { badges } = realtime;
  const doLogout = async () => {
    const ok = toast
      ? await toast.confirmer({
          titre: "Déconnexion",
          message: "Voulez-vous fermer votre session caissier ?",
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
          <span>{user?.nom} (Caissier)</span>
        </div>
        <NavLink to="/caissier/saisie"><TicketIcon size={16} /> Ajout</NavLink>
        <NavLink to="/caissier/reservations">
          <CalendarIcon size={16} />
          <span>Réservations</span>
          {badges.nouvelles_reservations > 0 && (
            <span className="nav-badge" title={`${badges.nouvelles_reservations} réservation(s) en attente à traiter`}>
              {badges.nouvelles_reservations > 99 ? "99+" : badges.nouvelles_reservations}
            </span>
          )}
        </NavLink>
        <NavLink to="/caissier/messages">
          <MessageCircleIcon size={16} />
          <span>Messages</span>
          {badges.messages_non_lus > 0 && (
            <span className="nav-badge" title={`${badges.messages_non_lus} message(s) non lu(s)`}>
              {badges.messages_non_lus > 99 ? "99+" : badges.messages_non_lus}
            </span>
          )}
        </NavLink>
        <NavLink to="/caissier/clients"><UsersIcon size={16} /> Clients</NavLink>
        <NavLink to="/caissier/configuration"><SettingsIcon size={16} /> Configuration</NavLink>
        <NavLink to="/caissier/historique"><HistoryIcon size={16} /> Historique</NavLink>
        <NavLink to="/caissier/bilan"><BarChartIcon size={16} /> Bilan</NavLink>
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