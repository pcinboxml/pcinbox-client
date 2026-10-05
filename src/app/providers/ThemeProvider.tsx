"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_THEME,
  THEME_KEY,
  applyThemeToDocument,
  getStoredTheme,
  isValidTheme,
  setStoredTheme,
  type ThemeName,
} from "@/app/utils/themeStorage";

type ThemeContextValue = {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Siempre DEFAULT en el primer render (SSR + hydration). El script FOUC
  // ya aplicó .dark en <html>; sincronizamos el estado React en useEffect.
  const [theme, setThemeState] = useState<ThemeName>(DEFAULT_THEME);

  useEffect(() => {
    const stored = getStoredTheme();
    setThemeState(stored);
    applyThemeToDocument(stored);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_KEY) return;
      const next = isValidTheme(event.newValue)
        ? event.newValue
        : DEFAULT_THEME;
      setThemeState(next);
      applyThemeToDocument(next);
      if (!isValidTheme(event.newValue)) {
        setStoredTheme(DEFAULT_THEME);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    const safe = isValidTheme(next) ? next : DEFAULT_THEME;
    setThemeState(safe);
    setStoredTheme(safe);
    applyThemeToDocument(safe);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useThemeMode(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeMode must be used within ThemeProvider");
  }
  return ctx;
}
