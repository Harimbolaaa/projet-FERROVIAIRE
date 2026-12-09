import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import ThemeSwitch from "./ThemeSwitch";
import AuroraBackground from "@/components/AuroraBackground";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ChevronDownIcon, LogoutIcon, MenuIcon, XIcon } from "./Icons";

function isRouteActive(pathname, to, end) {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(to + "/");
}

function SidebarGroup({ group, pathname, navCls, closeMobile }) {
  const hasActiveChild = group.items.some((item) => isRouteActive(pathname, item.to, item.end));
  const [open, setOpen] = useState(() => group.defaultOpen ?? true);
  const [prevActive, setPrevActive] = useState(hasActiveChild);

  if (hasActiveChild !== prevActive) {
    setPrevActive(hasActiveChild);
    if (hasActiveChild) setOpen(true);
  }

  const totalBadge = group.items.reduce((sum, item) => sum + (Number(item.badge) || 0), 0);
  const GroupIcon = group.icon;

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[12px] font-bold uppercase tracking-wider transition-colors cursor-pointer",
          hasActiveChild
            ? "text-violet-700 dark:text-violet-300 bg-violet-500/[0.08]"
            : "text-muted-foreground hover:text-foreground hover:bg-slate-900/5 dark:hover:bg-white/[0.04]"
        )}
      >
        {GroupIcon && <GroupIcon size={14} className="shrink-0 opacity-85" />}
        <span className="flex-1 truncate">{group.label}</span>
        {!open && totalBadge > 0 && (
          <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
            {totalBadge > 99 ? "99+" : totalBadge}
          </Badge>
        )}
        <ChevronDownIcon
          size={14}
          className={cn("shrink-0 transition-transform duration-150", open ? "rotate-0" : "-rotate-90")}
        />
      </button>

      {open && (
        <div className="ml-2.5 pl-2 border-l border-slate-900/10 dark:border-white/[0.09] flex flex-col gap-0.5">
          {group.items.map((item) => {
            const ItemIcon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={navCls} onClick={closeMobile}>
                {ItemIcon && <ItemIcon size={15} />}
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge > 0 && (
                  <Badge
                    variant="destructive"
                    className="px-1.5 py-0 text-[10.5px]"
                    title={item.badgeTitle}
                  >
                    {item.badge > 99 ? "99+" : item.badge}
                  </Badge>
                )}
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AppShell({
  roleLabel,
  roleIcon,
  userName,
  navSections,
  navLabel,
  onLogout,
  children,
}) {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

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

      <aside
        className={cn(
          "sidebar no-print z-40 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 overflow-y-auto",
          mobileOpen
            ? "fixed inset-x-0 top-[53px] max-h-[calc(100vh-53px)] flex w-full shadow-2xl lg:static lg:max-h-none lg:w-56"
            : "hidden lg:flex lg:w-56"
        )}
      >
        <div className="sidebar-header hidden lg:flex">
          <div className="sidebar-brand">
            <div className="sidebar-logo-chip">
              <img src="/logo-fce.png" alt="Logo Gare FCE" />
            </div>
            <h2>Gare FCE</h2>
          </div>
        </div>

        <div className="sidebar-user">
          {roleIcon}
          <span className="truncate">
            {userName} ({roleLabel})
          </span>
        </div>

        <nav className="flex flex-col gap-2 flex-1" aria-label={navLabel}>
          {navSections.map((section) => {
            if (section.type === "group") {
              return (
                <SidebarGroup
                  key={section.id}
                  group={section}
                  pathname={pathname}
                  navCls={navCls}
                  closeMobile={closeMobile}
                />
              );
            }
            const ItemIcon = section.icon;
            return (
              <NavLink
                key={section.to}
                to={section.to}
                end={section.end}
                className={navCls}
                onClick={closeMobile}
              >
                {ItemIcon && <ItemIcon size={15} />}
                <span className="flex-1 truncate">{section.label}</span>
                {section.badge > 0 && (
                  <Badge
                    variant="destructive"
                    className="px-1.5 py-0 text-[10.5px]"
                    title={section.badgeTitle}
                  >
                    {section.badge > 99 ? "99+" : section.badge}
                  </Badge>
                )}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b border-slate-900/10 dark:border-white/[0.08] bg-white/75 dark:bg-[#070612]/80 backdrop-blur-2xl px-3.5 sm:px-5 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden h-8 w-8 shrink-0"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu"
            >
              {mobileOpen ? <XIcon size={17} /> : <MenuIcon size={17} />}
            </Button>
            <div className="flex items-center gap-2 lg:hidden">
              <div className="sidebar-logo-chip">
                <img src="/logo-fce.png" alt="Logo Gare FCE" />
              </div>
              <span className="hidden sm:inline font-bold text-sm truncate">Gare FCE · {roleLabel}</span>
            </div>
            <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-slate-900/10 dark:border-white/[0.1] bg-slate-900/[0.03] dark:bg-white/[0.04] px-3 py-1 text-xs font-medium text-foreground min-w-0">
              {roleIcon}
              <span className="truncate max-w-[220px]">{userName}</span>
              <span className="text-muted-foreground">· {roleLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <ThemeSwitch />
            <Button variant="destructive" size="sm" onClick={onLogout}>
              <LogoutIcon size={14} /> Déconnexion
            </Button>
          </div>
        </header>

        <main className="main flex-1 min-w-0 p-3.5 sm:p-4">{children}</main>
      </div>
    </div>
  );
}
