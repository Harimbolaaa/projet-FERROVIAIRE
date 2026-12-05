import { useTheme } from "../ThemeContext";

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function AutoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

export default function ThemeSwitch() {
  const { mode, setMode } = useTheme();

  return (
    <div className="theme-toggle" title="Changer de thème">
      <button
        type="button"
        className={mode === "light" ? "active" : ""}
        onClick={() => setMode("light")}
        aria-label="Mode clair"
        title="Mode clair"
      >
        <SunIcon />
      </button>
      <button
        type="button"
        className={mode === "dark" ? "active" : ""}
        onClick={() => setMode("dark")}
        aria-label="Mode sombre"
        title="Mode sombre"
      >
        <MoonIcon />
      </button>
      <button
        type="button"
        className={mode === "auto" ? "active" : ""}
        onClick={() => setMode("auto")}
        aria-label="Thème automatique (celui du système)"
        title="Automatique (celui du système)"
      >
        <AutoIcon />
      </button>
    </div>
  );
}