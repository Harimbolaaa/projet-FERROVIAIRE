import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import { useStaffRealtime } from "../utils/useStaffRealtime";
import ThemeSwitch from "../components/ThemeSwitch";
import AuroraBackground from "@/components/AuroraBackground";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
  MenuIcon,
  XIcon,
} from "../components/Icons";

export default function CaissierLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const realtime = useStaffRealtime();
  const { badges } = realtime;
  const [mobileOpen, setMobileOpen] = useState(false);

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

  const navCls = ({ isActive }) =>
    cn(
      "flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150 border",
      isActive
        ? "bg-violet-500/14 text-violet-700 dark:text-violet-300 border-violet-500/30 font-semibold shadow-[0_0_16px_rgba(124,58,237,0.16)]"
        : "text-foreground/85 border-transparent hover:bg-slate-900/5 dark:hover:bg-white/[0.06] hover:text-violet-600 dark:hover:text-violet-300"
    );

  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="app-shell relative min-h-screen flex flex-col lg:flex-row">
      <AuroraBackground />

      <div className="no-print sticky top-0 z-40 flex items-center justify-between border-b border-slate-900/10 dark:border-white/[0.08] bg-white/75 dark:bg-[#070612]/80 backdrop-blur-2xl px-4 py-2.5 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="sidebar-logo-chip"><img src="/logo-fce.png" alt="Logo Gare FCE" /></div>
          <span className="font-bold text-sm">Gare FCE · Caissier</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeSwitch />
          <Button variant="outline" size="icon" onClick={() => setMobileOpen((v) => !v)} aria-label="Menu">
            {mobileOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
          </Button>
        </div>
      </div>

      <aside className={cn(
        "sidebar no-print z-30 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 overflow-y-auto",
        mobileOpen ? "flex w-full lg:w-56" : "hidden lg:flex lg:w-56"
      )}>
        <div className="sidebar-header hidden lg:flex">
          <div className="sidebar-brand">
            <div className="sidebar-logo-chip"><img src="/logo-fce.png" alt="Logo Gare FCE" /></div>
            <h2>Gare FCE</h2>
          </div>
          <ThemeSwitch />
        </div>
        <div className="sidebar-user">
          <UserIcon size={14} className="text-primary" />
          <span className="truncate">{user?.nom} (Caissier)</span>
        </div>
        <nav className="flex flex-col gap-1 flex-1" aria-label="Navigation caissier">
          <NavLink to="/caissier/saisie" className={navCls} onClick={closeMobile}><TicketIcon size={15} /> Ajout</NavLink>
          <NavLink to="/caissier/reservations" className={navCls} onClick={closeMobile}>
            <CalendarIcon size={15} />
            <span className="flex-1">Réservations</span>
            {badges.nouvelles_reservations > 0 && (
              <Badge variant="destructive" className="px-1.5 py-0 text-[10.5px]" title={`${badges.nouvelles_reservations} réservation(s) en attente à traiter`}>
                {badges.nouvelles_reservations > 99 ? "99+" : badges.nouvelles_reservations}
              </Badge>
            )}
          </NavLink>
          <NavLink to="/caissier/messages" className={navCls} onClick={closeMobile}>
            <MessageCircleIcon size={15} />
            <span className="flex-1">Messages</span>
            {badges.messages_non_lus > 0 && (
              <Badge variant="destructive" className="px-1.5 py-0 text-[10.5px]" title={`${badges.messages_non_lus} message(s) non lu(s)`}>
                {badges.messages_non_lus > 99 ? "99+" : badges.messages_non_lus}
              </Badge>
            )}
          </NavLink>
          <NavLink to="/caissier/clients" className={navCls} onClick={closeMobile}><UsersIcon size={15} /> Clients</NavLink>
          <NavLink to="/caissier/configuration" className={navCls} onClick={closeMobile}><SettingsIcon size={15} /> Configuration</NavLink>
          <NavLink to="/caissier/historique" className={navCls} onClick={closeMobile}><HistoryIcon size={15} /> Historique</NavLink>
          <NavLink to="/caissier/bilan" className={navCls} onClick={closeMobile}><BarChartIcon size={15} /> Bilan</NavLink>
        </nav>
        <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10">
          <Button variant="destructive" size="sm" className="w-full" onClick={doLogout}>
            <LogoutIcon size={15} /> Déconnexion
          </Button>
        </div>
      </aside>
      <main className="main flex-1 min-w-0 p-3.5 sm:p-4">
        <Outlet context={realtime} />
      </main>
    </div>
  );
}