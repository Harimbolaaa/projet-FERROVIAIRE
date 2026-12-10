import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell, PanelLeftClose, PanelLeftOpen } from "lucide-react";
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

function isNavItemActive(item, pathname, search) {
  const [baseTo, queryStr] = String(item.to || "").split("?");
  if (!isRouteActive(pathname, baseTo, item.end)) return false;
  const currentParams = new URLSearchParams(search || "");
  if (queryStr) {
    const targetParams = new URLSearchParams(queryStr);
    for (const [k, v] of targetParams.entries()) {
      if (currentParams.get(k) !== v) return false;
    }
    return true;
  }
  if (item.excludeTab && currentParams.get("tab") === item.excludeTab) {
    return false;
  }
  return true;
}

function SidebarNavItem({ item, pathname, search, compact, closeMobile }) {
  const ItemIcon = item.icon;
  const badgeCount = Number(item.badge) || 0;
  const badgeText = badgeCount > 99 ? "99+" : badgeCount;
  const isActive = isNavItemActive(item, pathname, search);

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={closeMobile}
      title={compact ? item.label : undefined}
      aria-label={item.label}
      className={cn(
        "group relative flex items-center rounded-xl text-[13px] transition-all duration-150 border",
        compact ? "justify-center h-10 w-11 mx-auto px-0" : "gap-2.5 px-2.5 py-2 w-full",
        isActive
          ? "bg-gradient-to-r from-[#9333ea] via-[#7c3aed] to-[#2563eb] text-white font-bold border-violet-300/60 dark:border-violet-400/50 shadow-[0_8px_22px_-4px_rgba(124,58,237,0.65)]"
          : "font-medium text-foreground/85 border-transparent hover:bg-violet-500/12 dark:hover:bg-violet-500/18 hover:text-violet-700 dark:hover:text-violet-200 hover:border-violet-500/25"
      )}
    >
      {!compact && isActive && (
        <span
          className="h-4 w-1 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9] shrink-0"
          aria-hidden="true"
        />
      )}
      {ItemIcon && (
        <ItemIcon
          size={compact ? 18 : 16}
          className={cn(
            "shrink-0 transition-transform duration-150",
            isActive ? "text-white scale-105" : "opacity-80 group-hover:opacity-100"
          )}
        />
      )}
      {!compact && <span className="flex-1 truncate">{item.label}</span>}
      {badgeCount > 0 && (
        <Badge
          variant={isActive ? "secondary" : "destructive"}
          title={item.badgeTitle}
          className={cn(
            "tabular-nums leading-none",
            compact
              ? "absolute -top-1 -right-1 px-1 min-w-[17px] h-[17px] text-[9.5px] justify-center"
              : "px-1.5 py-0.5 text-[10.5px]",
            isActive
              ? "bg-white text-violet-700 border-white font-extrabold shadow-sm hover:bg-white"
              : "bg-red-600 text-white border-red-600 font-bold shadow-xs"
          )}
        >
          {badgeText}
        </Badge>
      )}
    </NavLink>
  );
}

function SidebarGroup({ group, pathname, search, compact, closeMobile }) {
  const hasActiveChild = group.items.some((item) => isNavItemActive(item, pathname, search));
  const [open, setOpen] = useState(() => group.defaultOpen ?? true);
  const [prevActive, setPrevActive] = useState(hasActiveChild);

  if (hasActiveChild !== prevActive) {
    setPrevActive(hasActiveChild);
    if (hasActiveChild) setOpen(true);
  }

  const totalBadge = group.items.reduce((sum, item) => sum + (Number(item.badge) || 0), 0);
  const GroupIcon = group.icon;

  if (compact) {
    return (
      <div className="space-y-1 pt-2 border-t border-slate-900/10 dark:border-white/[0.09] first:border-t-0 first:pt-0">
        <div
          title={group.label}
          className={cn(
            "flex items-center justify-center py-0.5 text-[10px]",
            hasActiveChild ? "text-violet-600 dark:text-violet-300" : "text-muted-foreground/70"
          )}
        >
          {GroupIcon ? <GroupIcon size={13} /> : <span className="h-1 w-4 rounded-full bg-current" />}
        </div>
        <div className="flex flex-col gap-1">
          {group.items.map((item) => (
            <SidebarNavItem
              key={item.to}
              item={item}
              pathname={pathname}
              search={search}
              compact
              closeMobile={closeMobile}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[11.5px] font-bold uppercase tracking-wider transition-all cursor-pointer border",
          hasActiveChild
            ? "bg-gradient-to-r from-violet-500/20 via-indigo-500/14 to-blue-500/10 text-violet-800 dark:text-violet-200 border-violet-500/35 shadow-sm"
            : "border-transparent text-muted-foreground hover:text-foreground hover:bg-slate-900/5 dark:hover:bg-white/[0.05]"
        )}
      >
        {GroupIcon && (
          <GroupIcon
            size={14}
            className={cn("shrink-0", hasActiveChild ? "text-violet-600 dark:text-violet-300" : "opacity-85")}
          />
        )}
        <span className="flex-1 truncate">{group.label}</span>
        {!open && totalBadge > 0 && (
          <Badge variant="destructive" className="px-1.5 py-0 text-[10px] bg-red-600 text-white border-red-600 font-bold">
            {totalBadge > 99 ? "99+" : totalBadge}
          </Badge>
        )}
        <ChevronDownIcon
          size={14}
          className={cn("shrink-0 transition-transform duration-150", open ? "rotate-0" : "-rotate-90")}
        />
      </button>

      {open && (
        <div className="ml-2.5 pl-2 border-l-2 border-violet-500/20 dark:border-violet-400/20 flex flex-col gap-1">
          {group.items.map((item) => (
            <SidebarNavItem
              key={item.to}
              item={item}
              pathname={pathname}
              search={search}
              compact={false}
              closeMobile={closeMobile}
            />
          ))}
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
  notifications = [],
  onLogout,
  children,
}) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // Étendu par défaut sur grand écran (lg+), replié (tiroir fermé) par défaut sur petit écran.
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const closeMobile = () => setMobileOpen(false);
  const compact = collapsed && !mobileOpen;

  const activeNotifications = notifications.filter((n) => (Number(n.count) || 0) > 0);
  const totalNotifCount = activeNotifications.reduce((sum, n) => sum + (Number(n.count) || 0), 0);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    if (!notifOpen) return;
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);

  return (
    <div className="app-shell relative min-h-screen flex flex-col lg:flex-row">
      <AuroraBackground />

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label={navLabel}
        className={cn(
          "sidebar no-print z-40 transition-all duration-200 ease-out overflow-y-auto overflow-x-hidden",
          "lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:flex lg:flex-col",
          compact ? "lg:w-[74px] lg:px-2" : "lg:w-64 lg:px-3",
          mobileOpen
            ? "fixed inset-y-0 left-0 flex flex-col w-72 max-w-[85vw] shadow-2xl"
            : "hidden"
        )}
      >
        <div
          className={cn(
            "sidebar-header flex items-center gap-2 mb-1",
            compact ? "flex-col justify-center gap-2 px-0" : "justify-between px-1"
          )}
        >
          <div className={cn("sidebar-brand", compact && "justify-center")}>
            <div className="sidebar-logo-chip" title="Gare FCE">
              <img src="/logo-fce.png" alt="Logo Gare FCE" />
            </div>
            {!compact && <h2 className="font-bold tracking-tight truncate">Gare FCE</h2>}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:inline-flex h-8 w-8 rounded-xl text-muted-foreground hover:text-violet-600 dark:hover:text-violet-300 hover:bg-violet-500/12"
            title={collapsed ? "Déplier le menu" : "Réduire le menu"}
            aria-label={collapsed ? "Déplier le menu" : "Réduire le menu"}
            aria-expanded={!collapsed}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closeMobile}
            className="lg:hidden h-8 w-8 rounded-xl"
            aria-label="Fermer le menu"
          >
            <XIcon size={17} />
          </Button>
        </div>

        <div
          className={cn(
            "sidebar-user",
            compact ? "justify-center px-0 py-2" : "px-2 py-1.5"
          )}
          title={`${userName} (${roleLabel})`}
        >
          <span className="shrink-0 text-violet-600 dark:text-violet-300">{roleIcon}</span>
          {!compact && (
            <span className="truncate font-medium text-foreground/85">
              {userName} <span className="text-muted-foreground">({roleLabel})</span>
            </span>
          )}
        </div>

        <nav className={cn("flex flex-col flex-1", compact ? "gap-1.5" : "gap-2")} aria-label={navLabel}>
          {navSections.map((section) => {
            if (section.type === "group") {
              return (
                <SidebarGroup
                  key={section.id}
                  group={section}
                  pathname={pathname}
                  search={search}
                  compact={compact}
                  closeMobile={closeMobile}
                />
              );
            }
            return (
              <SidebarNavItem
                key={section.to}
                item={section}
                pathname={pathname}
                search={search}
                compact={compact}
                closeMobile={closeMobile}
              />
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-900/10 dark:border-white/[0.08] bg-white/85 dark:bg-[#070612]/88 backdrop-blur-2xl px-3 sm:px-5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden h-8 w-8 shrink-0"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <XIcon size={17} /> : <MenuIcon size={17} />}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="hidden lg:inline-flex h-8 w-8 shrink-0"
              onClick={() => setCollapsed((v) => !v)}
              title={collapsed ? "Déplier le menu" : "Réduire le menu"}
              aria-label={collapsed ? "Déplier le menu" : "Réduire le menu"}
              aria-expanded={!collapsed}
            >
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </Button>

            <div className="flex items-center gap-2 lg:hidden min-w-0">
              <div className="sidebar-logo-chip shrink-0">
                <img src="/logo-fce.png" alt="Logo Gare FCE" />
              </div>
              <span className="font-bold text-xs sm:text-sm truncate">Gare FCE · {roleLabel}</span>
            </div>

            <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-slate-900/10 dark:border-white/[0.1] bg-slate-900/[0.03] dark:bg-white/[0.04] px-3 py-1 text-xs font-medium text-foreground min-w-0">
              {roleIcon}
              <span className="truncate max-w-[220px]">{userName}</span>
              <span className="text-muted-foreground shrink-0">· {roleLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {notifications.length > 0 && (
              <div className="relative" ref={notifRef}>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative h-8 w-8 rounded-full"
                  title={
                    totalNotifCount > 0
                      ? `${totalNotifCount} notification(s) non lue(s)`
                      : "Notifications"
                  }
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                >
                  <Bell size={15} className={totalNotifCount > 0 ? "text-violet-600 dark:text-violet-300" : ""} />
                  {totalNotifCount > 0 && (
                    <Badge
                      variant="destructive"
                      className="absolute -top-1.5 -right-1.5 px-1 min-w-[18px] h-[18px] text-[10px] justify-center tabular-nums leading-none shadow-sm"
                    >
                      {totalNotifCount > 99 ? "99+" : totalNotifCount}
                    </Badge>
                  )}
                </Button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-slate-900/12 dark:border-white/[0.14] bg-white/95 dark:bg-[#0d0c1d]/95 backdrop-blur-2xl shadow-2xl p-2 z-50">
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-900/10 dark:border-white/[0.08] mb-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Notifications
                      </span>
                      {totalNotifCount > 0 && (
                        <Badge variant="destructive" className="text-[10px] px-1.5 py-0 tabular-nums">
                          {totalNotifCount} non lu{totalNotifCount > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                    {activeNotifications.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                        Aucune notification non lue.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {activeNotifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate(n.to);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-violet-500/12 dark:hover:bg-violet-500/18 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-foreground truncate">{n.label}</div>
                              {n.description && (
                                <div className="text-[11px] text-muted-foreground truncate">
                                  {n.description}
                                </div>
                              )}
                            </div>
                            <Badge variant="destructive" className="tabular-nums text-[10.5px] px-1.5 py-0.5 shrink-0">
                              {n.count > 99 ? "99+" : n.count}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <ThemeSwitch />
            <Button
              variant="destructive"
              size="sm"
              onClick={onLogout}
              title="Déconnexion"
              aria-label="Déconnexion"
              className="px-2.5 sm:px-3"
            >
              <LogoutIcon size={14} />
              <span className="hidden sm:inline">Déconnexion</span>
            </Button>
          </div>
        </header>

        <main className="main flex-1 min-w-0 p-3 sm:p-4 lg:p-5">{children}</main>
      </div>
    </div>
  );
}
