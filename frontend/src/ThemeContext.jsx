import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(localStorage.getItem("themeMode") || "dark"); // light | dark | auto
  const [resolved, setResolved] = useState(() => {
    const saved = localStorage.getItem("themeMode") || "dark";
    if (saved === "auto" && typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    localStorage.setItem("themeMode", mode);
    const apply = () => {
      let r = mode;
      if (mode === "auto") {
        r = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      setResolved(r);
      document.documentElement.setAttribute("data-theme", r);
      document.documentElement.classList.toggle("dark", r === "dark");
    };
    apply();
    if (mode === "auto") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = () => apply();
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    }
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ mode, setMode, resolved }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}