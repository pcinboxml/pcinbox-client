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
  isDarkSurfaceTheme,
  isValidTheme,
  setStoredTheme,
  type ThemeName,
} from "@/app/utils/themeStorage";

type ThemeContextValue = {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  /** Cicla claro → inverso → Cyberpunk → naranja → morada → azul → claro */
  toggleTheme: () => void;
  isDarkSurface: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_CYCLE: ThemeName[] = [
  "light",
  "inverse",
  "dark",
  "orange",
  "purple",
  "blue",
];

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Siempre DEFAULT en el primer render (SSR + hydration). El script FOUC
  // ya aplicó clases en <html>; sincronizamos el estado React en useEffect.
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
    const idx = THEME_CYCLE.indexOf(theme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    setTheme(next);
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      isDarkSurface: isDarkSurfaceTheme(theme),
    }),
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
