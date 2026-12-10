import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import AppShell from "../components/AppShell";
import {
  BarChartIcon,
  FileTextIcon,
  PackageIcon,
  SettingsIcon,
  MessageCircleIcon,
  ShieldIcon,
  TrainIcon,
  UsersIcon,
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

  const directMessagesUnread =
    (Number(badges.messages_non_lus) || 0) +
    (Number(badges.canaux?.caissier) || 0) +
    (Number(badges.canaux?.marchandise) || 0);
  const groupeUnread = Number(badges.canaux?.groupe) || 0;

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
      id: "messagerie",
      label: "Messagerie",
      icon: MessageCircleIcon,
      defaultOpen: true,
      items: [
        {
          to: "/admin/messages",
          excludeTab: "groupe",
          label: "Messages",
          icon: MessageCircleIcon,
          badge: directMessagesUnread,
          badgeTitle: `${directMessagesUnread} message(s) non lu(s)`,
        },
        {
          to: "/admin/messages?tab=groupe",
          label: "Groupe : Caissier & Marchandise",
          icon: UsersIcon,
          badge: groupeUnread,
          badgeTitle: `${groupeUnread} message(s) non lu(s) dans le groupe`,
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

  const notifications = [
    {
      id: "groupe",
      label: "Groupe : Caissier & Marchandise",
      description: badges.latest_groupe?.contenu
        ? `${badges.latest_groupe.sender_name} : ${badges.latest_groupe.contenu}`
        : "Messages d'équipe",
      count: groupeUnread,
      to: "/admin/messages?tab=groupe",
    },
    {
      id: "caissier",
      label: "Messages Caissier",
      description: "Discussion directe",
      count: Number(badges.canaux?.caissier) || 0,
      to: "/admin/messages?tab=caissier",
    },
    {
      id: "marchandise",
      label: "Messages Marchandise",
      description: "Discussion directe",
      count: Number(badges.canaux?.marchandise) || 0,
      to: "/admin/messages?tab=marchandise",
    },
    {
      id: "clients",
      label: "Clients externes",
      description: "Messages clients",
      count: Number(badges.messages_non_lus) || 0,
      to: "/admin/messages?tab=clients",
    },
  ];

  return (
    <AppShell
      roleLabel="Admin"
      roleIcon={<ShieldIcon size={14} className="text-primary shrink-0" />}
      userName={user?.nom}
      navSections={navSections}
      navLabel="Navigation administration"
      notifications={notifications}
      onLogout={doLogout}
    >
      <Outlet context={realtime} />
    </AppShell>
  );
}
