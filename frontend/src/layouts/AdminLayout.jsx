import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import AppShell from "../components/AppShell";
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
  TrainIcon,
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

  const navSections = [
    {
      type: "group",
      id: "voyageurs",
      label: "Voyageurs",
      icon: TrainIcon,
      defaultOpen: true,
      items: [
        { to: "/admin", end: true, label: "Statistiques Voyageurs", icon: FileTextIcon },
        { to: "/admin/bilan", label: "Bilan voyageurs", icon: BarChartIcon },
        {
          to: "/admin/reservations",
          label: "Réservations",
          icon: CalendarIcon,
          badge: badges.nouvelles_reservations,
          badgeTitle: `${badges.nouvelles_reservations} réservation(s) en attente à traiter`,
        },
        { to: "/admin/departs", label: "Départs & Capacité", icon: ClockIcon },
        { to: "/admin/parametres", label: "Param. Voyageurs", icon: SettingsIcon },
      ],
    },
    {
      type: "group",
      id: "marchandises",
      label: "Marchandises",
      icon: PackageIcon,
      defaultOpen: true,
      items: [
        { to: "/admin/statistiques-marchandises", label: "Stat. Marchandises", icon: PackageIcon },
        { to: "/admin/marchandises", label: "Bilan Marchandises", icon: BarChartIcon },
        { to: "/admin/parametre-marchandise", label: "Param. Marchandises", icon: SettingsIcon },
      ],
    },
    {
      type: "group",
      id: "relation-client",
      label: "Clients & Messages",
      icon: MessageCircleIcon,
      defaultOpen: true,
      items: [
        { to: "/admin/clients", label: "Clients", icon: UsersIcon },
        {
          to: "/admin/messages",
          label: "Messages",
          icon: MessageCircleIcon,
          badge: badges.messages_non_lus,
          badgeTitle: `${badges.messages_non_lus} message(s) non lu(s)`,
        },
      ],
    },
    {
      type: "item",
      to: "/admin/utilisateurs",
      label: "Utilisateurs",
      icon: ShieldIcon,
    },
  ];

  return (
    <AppShell
      roleLabel="Admin"
      roleIcon={<ShieldIcon size={14} className="text-primary shrink-0" />}
      userName={user?.nom}
      navSections={navSections}
      navLabel="Navigation administration"
      onLogout={doLogout}
    >
      <Outlet context={realtime} />
    </AppShell>
  );
}
