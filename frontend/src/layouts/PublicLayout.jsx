import { useState } from "react";
import { Outlet, NavLink, Link } from "react-router-dom";
import ThemeSwitch from "../components/ThemeSwitch";
import ClientMessenger from "../components/ClientMessenger";
import AuroraBackground from "@/components/AuroraBackground";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  HomeIcon,
  CompassIcon,
  TicketIcon,
  LoginIcon,
  MenuIcon,
  XIcon,
  MapPinIcon,
} from "../components/Icons";

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const fermerMenu = () => setMenuOpen(false);

  const navLinkCls = ({ isActive }) =>
    cn(
      "relative inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-2 text-sm font-medium transition-colors duration-150",
      isActive
        ? "text-foreground font-semibold after:absolute after:inset-x-3 after:-bottom-[1px] after:h-[2px] after:rounded-full after:bg-gradient-to-r after:from-violet-500 after:to-indigo-500"
        : "text-muted-foreground hover:text-foreground"
    );

  const mobileLinkCls = ({ isActive }) =>
    cn(
      "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
      isActive
        ? "bg-primary/15 text-primary border border-primary/25"
        : "text-foreground hover:bg-slate-900/5 dark:hover:bg-white/[0.06]"
    );

  return (
    <div className="relative min-h-screen flex flex-col text-foreground">
      <AuroraBackground />

      <header className="sticky top-0 z-40 border-b border-slate-900/10 dark:border-white/[0.08] bg-white/75 dark:bg-[#070612]/70 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 whitespace-nowrap shrink-0" onClick={fermerMenu}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-900/10">
              <img
                src="/logo-fce.png"
                alt="Logo officiel FCE depuis 1936"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="text-base font-extrabold tracking-tight text-foreground">
              Gare FCE
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-3" aria-label="Navigation principale">
            <NavLink to="/" end className={navLinkCls}>
              <HomeIcon size={14} />
              <span>Accueil</span>
            </NavLink>
            <NavLink to="/a-propos" className={navLinkCls}>
              <CompassIcon size={14} />
              <span>À propos</span>
            </NavLink>
            <NavLink to="/reserver" className={navLinkCls}>
              <TicketIcon size={14} />
              <span>Réservation</span>
            </NavLink>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeSwitch />
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/login">
                <LoginIcon size={14} />
                <span>Se connecter</span>
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="md:hidden"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
            </Button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-slate-900/10 dark:border-white/[0.08] bg-white/90 dark:bg-[#070612]/95 backdrop-blur-2xl">
            <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-4 py-3">
              <NavLink to="/" end onClick={fermerMenu} className={mobileLinkCls}>
                <HomeIcon size={16} /> Accueil
              </NavLink>
              <NavLink to="/a-propos" onClick={fermerMenu} className={mobileLinkCls}>
                <CompassIcon size={16} /> À propos
              </NavLink>
              <NavLink to="/reserver" onClick={fermerMenu} className={mobileLinkCls}>
                <TicketIcon size={16} /> Réservation
              </NavLink>
              <Button asChild className="mt-1.5 w-full">
                <Link to="/login" onClick={fermerMenu}>
                  <LoginIcon size={16} /> Se connecter
                </Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-12 border-t border-slate-900/10 dark:border-white/[0.08] bg-white/60 dark:bg-[#070612]/55 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-7 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-900/10">
              <img
                src="/logo-fce.png"
                alt="Logo FCE"
                className="h-full w-full object-contain"
              />
            </span>
            <div>
              <div className="text-sm font-bold text-foreground">Gare FCE Fianarantsoa</div>
              <div className="text-xs text-muted-foreground">
                Depuis 1936 · Efa Ela Nitaterana … Sady Mbola Hianteherana
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-muted-foreground">
            <Link to="/" className="hover:text-foreground transition-colors">Accueil</Link>
            <Link to="/a-propos" className="hover:text-foreground transition-colors">À propos</Link>
            <Link to="/reserver" className="hover:text-foreground transition-colors">Réservation</Link>
            <Link to="/login" className="hover:text-foreground transition-colors">Se connecter</Link>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPinIcon size={14} className="text-primary" />
            <span>Fianarantsoa – Manakara · Côte Est, Madagascar</span>
          </div>
        </div>
      </footer>

      <ClientMessenger />
    </div>
  );
}
