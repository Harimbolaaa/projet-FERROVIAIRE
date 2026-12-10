import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import AppShell from "../components/AppShell";
import {
  PackageIcon,
  HistoryIcon,
  BarChartIcon,
  MessageCircleIcon,
  UserIcon,
  UsersIcon,
} from "../components/Icons";

export default function MarchandiseLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const realtime = useStaffRealtime();
  const { badges } = realtime;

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

  const adminDirectUnread = Number(badges.canaux?.marchandise) || 0;
  const groupeUnread = Number(badges.canaux?.groupe) || 0;

  const navSections = [
    {
      type: "group",
      id: "expeditions",
      label: "Expéditions",
      icon: PackageIcon,
      defaultOpen: true,
      items: [
        { to: "/marchandise", end: true, label: "Ajout", icon: PackageIcon },
        { to: "/marchandise/historique", label: "Historique", icon: HistoryIcon },
        { to: "/marchandise/bilan", label: "Bilan", icon: BarChartIcon },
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
          to: "/marchandise/messages",
          excludeTab: "groupe",
          label: "Administration",
          icon: MessageCircleIcon,
          badge: adminDirectUnread,
          badgeTitle: `${adminDirectUnread} message(s) non lu(s) de l'Administration`,
        },
        {
          to: "/marchandise/messages?tab=groupe",
          label: "Groupe : Caissier & Marchandise",
          icon: UsersIcon,
          badge: groupeUnread,
          badgeTitle: `${groupeUnread} message(s) non lu(s) dans le groupe`,
        },
      ],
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
      to: "/marchandise/messages?tab=groupe",
    },
    {
      id: "admin",
      label: "Administration",
      description: "Discussion directe avec l'Admin",
      count: adminDirectUnread,
      to: "/marchandise/messages?tab=marchandise",
    },
  ];

  return (
    <AppShell
      roleLabel="Marchandises"
      roleIcon={<UserIcon size={14} className="text-primary shrink-0" />}
      userName={user?.nom}
      navSections={navSections}
      navLabel="Navigation marchandises"
      notifications={notifications}
      onLogout={doLogout}
    >
      <Outlet context={realtime} />
    </AppShell>
  );
}