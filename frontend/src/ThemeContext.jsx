import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(localStorage.getItem("themeMode") || "auto"); // light | dark | auto
  const [resolved, setResolved] = useState("light");

  useEffect(() => {
    localStorage.setItem("themeMode", mode);
    const apply = () => {
      let r = mode;
      if (mode === "auto") {
        r = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      setResolved(r);
      document.documentElement.setAttribute("data-theme", r);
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