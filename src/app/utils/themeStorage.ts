export const THEME_KEY = "pcinbox-theme";

/** Claro | Oscuro amarillo | Oscuro naranja (Halloween) */
export type ThemeName = "light" | "dark" | "orange";

export const DEFAULT_THEME: ThemeName = "light";

export const THEME_OPTIONS: {
  id: ThemeName;
  label: string;
  shortLabel: string;
}[] = [
  { id: "light", label: "Tema claro", shortLabel: "Claro" },
  { id: "dark", label: "Tema amarillo", shortLabel: "Amarillo" },
  { id: "orange", label: "Tema naranja", shortLabel: "Naranja" },
];

export function isValidTheme(value: unknown): value is ThemeName {
  return value === "light" || value === "dark" || value === "orange";
}

/** Superficie oscura (amarillo u naranja). */
export function isDarkSurfaceTheme(theme: ThemeName): boolean {
  return theme === "dark" || theme === "orange";
}

function readStorage(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

function writeStorage(value: ThemeName): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_KEY, value);
  } catch {
    // quota / private mode
  }
}

/** Lee y valida; si está corrupto/inválido fuerza light y corrige storage. */
export function getStoredTheme(): ThemeName {
  const raw = readStorage();
  if (isValidTheme(raw)) return raw;
  writeStorage(DEFAULT_THEME);
  return DEFAULT_THEME;
}

export function setStoredTheme(theme: ThemeName): void {
  const next = isValidTheme(theme) ? theme : DEFAULT_THEME;
  writeStorage(next);
}

export function applyThemeToDocument(theme: ThemeName): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const safe = isValidTheme(theme) ? theme : DEFAULT_THEME;

  root.classList.toggle("dark", isDarkSurfaceTheme(safe));
  root.classList.toggle("orange", safe === "orange");
  root.setAttribute("data-theme", safe);
  // Bootstrap solo light/dark
  root.setAttribute(
    "data-bs-theme",
    isDarkSurfaceTheme(safe) ? "dark" : "light",
  );
  root.style.colorScheme = isDarkSurfaceTheme(safe) ? "dark" : "light";
}

/** Script inline (sin imports) para layout — evita FOUC. */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_KEY)};var v=localStorage.getItem(k);if(v!=="light"&&v!=="dark"&&v!=="orange"){v="light";try{localStorage.setItem(k,v)}catch(e){}}var r=document.documentElement;var dark=v==="dark"||v==="orange";r.classList.toggle("dark",dark);r.classList.toggle("orange",v==="orange");r.setAttribute("data-theme",v);r.setAttribute("data-bs-theme",dark?"dark":"light");r.style.colorScheme=dark?"dark":"light"}catch(e){var d=document.documentElement;d.classList.remove("dark","orange");d.setAttribute("data-theme","light");d.setAttribute("data-bs-theme","light");d.style.colorScheme="light"}})();`;
