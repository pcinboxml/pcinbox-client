export const THEME_KEY = "pcinbox-theme";

export type ThemeName = "light" | "dark";

export const DEFAULT_THEME: ThemeName = "light";

export function isValidTheme(value: unknown): value is ThemeName {
  return value === "light" || value === "dark";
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

  if (safe === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.setAttribute("data-bs-theme", safe);
  root.style.colorScheme = safe;
}

/** Script inline (sin imports) para layout — evita FOUC. */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_KEY)};var v=localStorage.getItem(k);if(v!=="light"&&v!=="dark"){v="light";try{localStorage.setItem(k,v)}catch(e){}}var r=document.documentElement;if(v==="dark"){r.classList.add("dark")}else{r.classList.remove("dark")}r.setAttribute("data-bs-theme",v);r.style.colorScheme=v}catch(e){var d=document.documentElement;d.classList.remove("dark");d.setAttribute("data-bs-theme","light");d.style.colorScheme="light"}})();`;
