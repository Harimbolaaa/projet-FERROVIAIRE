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
      type: "item",
      to: "/marchandise/messages",
      label: "Messages",
      icon: MessageCircleIcon,
      badge: badges.internes_non_lus,
      badgeTitle: `${badges.internes_non_lus} message(s) d'équipe non lu(s)`,
    },
  ];

  return (
    <AppShell
      roleLabel="Marchandises"
      roleIcon={<UserIcon size={14} className="text-primary shrink-0" />}
      userName={user?.nom}
      navSections={navSections}
      navLabel="Navigation marchandises"
      onLogout={doLogout}
    >
      <Outlet context={realtime} />
    </AppShell>
  );
}