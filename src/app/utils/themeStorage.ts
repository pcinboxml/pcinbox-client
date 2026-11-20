export const THEME_KEY = "pcinbox-theme";

/**
 * Claro | Inverso | Cyberpunk | Morada | Azul
 * id `dark` = Cyberpunk (compat. storage)
 * `orange` retirado — se migra a DEFAULT_THEME
 */
export type ThemeName =
  | "light"
  | "inverse"
  | "dark"
  | "purple"
  | "blue";

export const DEFAULT_THEME: ThemeName = "light";

/** Valores legacy que ya no existen como tema. */
const LEGACY_THEME_MAP: Record<string, ThemeName> = {
  orange: DEFAULT_THEME,
};

export const THEME_OPTIONS: {
  id: ThemeName;
  label: string;
  shortLabel: string;
}[] = [
  { id: "light", label: "Tema claro", shortLabel: "Claro" },
  { id: "inverse", label: "Tema inverso", shortLabel: "Inverso" },
  { id: "dark", label: "Tema Cyberpunk", shortLabel: "Cyberpunk" },
  { id: "purple", label: "Tema morada", shortLabel: "Morada" },
  { id: "blue", label: "Tema azul", shortLabel: "Azul" },
];

export function isValidTheme(value: unknown): value is ThemeName {
  return (
    value === "light" ||
    value === "inverse" ||
    value === "dark" ||
    value === "purple" ||
    value === "blue"
  );
}

/** Superficie oscura (Inverso, Cyberpunk, morada o azul). */
export function isDarkSurfaceTheme(theme: ThemeName): boolean {
  return (
    theme === "inverse" ||
    theme === "dark" ||
    theme === "purple" ||
    theme === "blue"
  );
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

/** Lee y valida; migra legacy (p. ej. orange) e inválidos a default. */
export function getStoredTheme(): ThemeName {
  const raw = readStorage();
  if (raw != null && raw in LEGACY_THEME_MAP) {
    const migrated = LEGACY_THEME_MAP[raw];
    writeStorage(migrated);
    return migrated;
  }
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
  root.classList.toggle("inverse", safe === "inverse");
  root.classList.remove("orange"); // tema retirado
  root.classList.toggle("purple", safe === "purple");
  root.classList.toggle("blue", safe === "blue");
  root.setAttribute("data-theme", safe);
  root.setAttribute(
    "data-bs-theme",
    isDarkSurfaceTheme(safe) ? "dark" : "light",
  );
  root.style.colorScheme = isDarkSurfaceTheme(safe) ? "dark" : "light";
}

/** Script inline (sin imports) para layout — evita FOUC; migra orange → light. */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_KEY)};var v=localStorage.getItem(k);if(v==="orange"){v="light";try{localStorage.setItem(k,v)}catch(e){}}if(v!=="light"&&v!=="inverse"&&v!=="dark"&&v!=="purple"&&v!=="blue"){v="light";try{localStorage.setItem(k,v)}catch(e){}}var r=document.documentElement;var dark=v==="inverse"||v==="dark"||v==="purple"||v==="blue";r.classList.toggle("dark",dark);r.classList.toggle("inverse",v==="inverse");r.classList.remove("orange");r.classList.toggle("purple",v==="purple");r.classList.toggle("blue",v==="blue");r.setAttribute("data-theme",v);r.setAttribute("data-bs-theme",dark?"dark":"light");r.style.colorScheme=dark?"dark":"light"}catch(e){var d=document.documentElement;d.classList.remove("dark","inverse","orange","purple","blue");d.setAttribute("data-theme","light");d.setAttribute("data-bs-theme","light");d.style.colorScheme="light"}})();`;
