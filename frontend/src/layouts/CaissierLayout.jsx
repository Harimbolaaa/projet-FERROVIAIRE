import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import AppShell from "../components/AppShell";
import {
  TicketIcon,
  CalendarIcon,
  UsersIcon,
  HistoryIcon,
  BarChartIcon,
  SettingsIcon,
  MessageCircleIcon,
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

  const navSections = [
    {
      type: "group",
      id: "billetterie",
      label: "Billetterie & Voyages",
      icon: TicketIcon,
      defaultOpen: true,
      items: [
        { to: "/caissier/saisie", label: "Ajout", icon: TicketIcon },
        {
          to: "/caissier/reservations",
          label: "Réservations",
          icon: CalendarIcon,
          badge: badges.nouvelles_reservations,
          badgeTitle: `${badges.nouvelles_reservations} réservation(s) en attente à traiter`,
        },
        { to: "/caissier/historique", label: "Historique", icon: HistoryIcon },
        { to: "/caissier/bilan", label: "Bilan", icon: BarChartIcon },
      ],
    },
    {
      type: "group",
      id: "clients-support",
      label: "Clients & Messages",
      icon: MessageCircleIcon,
      defaultOpen: true,
      items: [
        { to: "/caissier/clients", label: "Clients", icon: UsersIcon },
        {
          to: "/caissier/messages",
          label: "Messages",
          icon: MessageCircleIcon,
          badge: (Number(badges.messages_non_lus) || 0) + (Number(badges.internes_non_lus) || 0),
          badgeTitle: `${(Number(badges.messages_non_lus) || 0) + (Number(badges.internes_non_lus) || 0)} message(s) non lu(s)`,
        },
      ],
    },
    {
      type: "item",
      to: "/caissier/configuration",
      label: "Configuration",
      icon: SettingsIcon,
    },
  ];

  return (
    <AppShell
      roleLabel="Caissier"
      roleIcon={<UserIcon size={14} className="text-primary shrink-0" />}
      userName={user?.nom}
      navSections={navSections}
      navLabel="Navigation caissier"
      onLogout={doLogout}
    >
      <Outlet context={realtime} />
    </AppShell>
  );
}