import { useTheme } from "../ThemeContext";
import { Sun, Moon, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ThemeSwitch() {
  const { mode, setMode } = useTheme();

  const items = [
    { id: "light", label: "Mode clair", title: "Mode clair", Icon: Sun },
    { id: "dark", label: "Mode sombre", title: "Mode sombre", Icon: Moon },
    { id: "auto", label: "Thème automatique (celui du système)", title: "Automatique (celui du système)", Icon: Monitor },
  ];

  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-slate-900/12 dark:border-white/[0.12] bg-white/70 dark:bg-[#0d0b1a]/70 backdrop-blur-xl p-1 shadow-sm"
      title="Changer de thème"
      role="group"
      aria-label="Sélecteur de thème"
    >
      {items.map(({ id, label, title, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            aria-label={label}
            aria-pressed={active}
            title={title}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center rounded-full transition-all duration-150 cursor-pointer",
              active
                ? "bg-gradient-to-r from-[#8b2cf5] to-[#4f46e5] text-white shadow-[0_0_12px_rgba(124,58,237,0.5)]"
                : "text-muted-foreground hover:text-foreground hover:bg-slate-900/5 dark:hover:bg-white/[0.08]"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}