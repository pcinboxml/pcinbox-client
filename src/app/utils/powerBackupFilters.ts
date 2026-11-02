import { productCatalogText } from "./catalogText";
import { hardenText } from "./looseMatch";

/** Regulador de voltaje o no break / UPS. El texto del proveedor no es fijo. */
export type PowerBackupKind = "regulador" | "nobreak";

export const POWER_BACKUP_FILTER_OPTIONS: { id: PowerBackupKind; label: string }[] = [
  { id: "regulador", label: "Regulador" },
  { id: "nobreak", label: "No break" },
];

const HARD_ACCESSORY = new Set([
  "bateria",
  "baterias",
  "battery",
  "batteries",
  "pila",
  "pilas",
  "cargador",
  "cargadores",
  "charger",
  "chargers",
]);

const SOFT_ACCESSORY = new Set([
  "supresor",
  "supresores",
  "protector",
  "protectores",
  "multicontacto",
  "multicontactos",
  "barra",
]);

const NOBREAK_PACKED = ["nobreak", "nobrek", "nobreack", "nobraek", "nobrake"];

function packed(value: string): string {
  return value.replace(/[^a-z0-9]/g, "");
}

function tokensOf(value: string): string[] {
  return value.split(" ").filter(Boolean);
}

function isUpsToken(token: string): boolean {
  if (token === "ups") return true;
  return token.startsWith("ups") && /^\d/.test(token.slice(3));
}

function isAvrToken(token: string): boolean {
  if (token === "avr") return true;
  return token.startsWith("avr") && /^\d/.test(token.slice(3));
}

function isReguladorToken(token: string): boolean {
  return token.startsWith("regulador") || token.startsWith("estabilizador");
}

/** "no break", "no-break", "nobreak" y typos cortos. "backups" no entra. */
function hasNobreakSignal(text: string): boolean {
  const hardened = hardenText(text);
  if (!hardened) return false;
  const tokens = tokensOf(hardened);
  const blob = packed(hardened);
  if (NOBREAK_PACKED.some((word) => blob.includes(word))) return true;
  if (tokens.some(isUpsToken)) return true;
  if (blob.includes("uninterruptible")) return true;
  if (
    blob.includes("alimentacionininterrumpida") ||
    blob.includes("energiaininterrumpida")
  ) {
    return true;
  }
  for (let index = 0; index < tokens.length - 1; index += 1) {
    const next = tokens[index + 1];
    if (
      tokens[index] === "no" &&
      (next === "break" || next === "breaks" || next === "brek" || next === "breks")
    ) {
      return true;
    }
  }
  return false;
}

/** "regulador", "reguladores", "estabilizador" o AVR. "voltaje regulado" no entra. */
function hasReguladorSignal(text: string): boolean {
  const hardened = hardenText(text);
  if (!hardened) return false;
  const tokens = tokensOf(hardened);
  if (tokens.some(isReguladorToken) || tokens.some(isAvrToken)) return true;
  return packed(hardened).includes("voltageregulator");
}

/**
 * Quita menciones de compatibilidad ("para no break", "batería para ups")
 * para que un regulador no se clasifique como no break por esa frase.
 */
function withoutCompatibilityMentions(value: unknown): string {
  return hardenText(value)
    .replace(
      /\b(?:para|compatible con|repuesto para|reemplazo para|bateria para|baterias para|bateria de|baterias de|pila para|pilas para)\s+(?:no breaks|no break|nobreaks|nobreak|nobrek|ups\d*|ups)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function kindIndex(tokens: string[]): number {
  return tokens.findIndex(
    (token, index) =>
      isUpsToken(token) ||
      isReguladorToken(token) ||
      token.startsWith("nobreak") ||
      token.startsWith("nobrek") ||
      (token === "no" &&
        (tokens[index + 1] === "break" || tokens[index + 1] === "breaks")),
  );
}

/** Batería, cargador o supresor: mencionan "no break" pero no son el equipo. */
function isAccessoryProductName(name: string): boolean {
  const tokens = tokensOf(hardenText(name));
  if (!tokens.length) return false;
  const head = tokens.slice(0, 4);
  if (head.some((token) => HARD_ACCESSORY.has(token))) {
    const hardAt = tokens.findIndex((token) => HARD_ACCESSORY.has(token));
    const equipmentAt = kindIndex(tokens);
    if (equipmentAt >= 0 && equipmentAt < hardAt) return false;
    return true;
  }
  if (
    head.some((token) => SOFT_ACCESSORY.has(token)) &&
    !hasReguladorSignal(name) &&
    !hasNobreakSignal(name)
  ) {
    return true;
  }
  return false;
}

function earlierKind(text: string): PowerBackupKind | null {
  const tokens = tokensOf(text);
  let nobreakAt = -1;
  let reguladorAt = -1;
  tokens.forEach((token, index) => {
    const nobreak =
      isUpsToken(token) ||
      token.startsWith("nobreak") ||
      token.startsWith("nobrek") ||
      (token === "no" &&
        (tokens[index + 1] === "break" || tokens[index + 1] === "breaks"));
    const regulador = isReguladorToken(token) || isAvrToken(token);
    if (nobreak && nobreakAt < 0) nobreakAt = index;
    if (regulador && reguladorAt < 0) reguladorAt = index;
  });
  if (nobreakAt < 0 && reguladorAt < 0) return null;
  if (reguladorAt < 0) return "nobreak";
  if (nobreakAt < 0) return "regulador";
  return reguladorAt < nobreakAt ? "regulador" : "nobreak";
}

/**
 * En el nombre gana la palabra que aparece primero ("REGULADOR…" vs "NO BREAK… AVR").
 * En la ficha, si dice las dos, es un no break con AVR.
 */
function kindFromText(text: string, preferEarlier: boolean): PowerBackupKind | null {
  const cleaned = withoutCompatibilityMentions(text);
  const nobreak = hasNobreakSignal(cleaned);
  const regulador = hasReguladorSignal(cleaned);
  if (nobreak && regulador) {
    return preferEarlier ? earlierKind(cleaned) ?? "nobreak" : "nobreak";
  }
  if (nobreak) return "nobreak";
  if (regulador) return "regulador";
  return null;
}

type NamedProduct = {
  name?: string | null;
  description?: string | null;
  sku?: string | null;
  upc?: string | null;
  idProductExt?: string | null;
  nameMarca?: string | null;
  caracteristicas?: unknown;
};

function asNamedProduct(source: unknown): NamedProduct {
  if (source != null && typeof source === "object" && !Array.isArray(source)) {
    return source as NamedProduct;
  }
  return {};
}

/**
 * La categoría combinada y las que el proveedor parte
 * ("NO BREAKS", "REGULADORES DE VOLTAJE", con o sin acento y coma).
 */
export function isPowerBackupCategoryName(name: unknown): boolean {
  const text = hardenText(name);
  if (!text) return false;
  const nobreak = hasNobreakSignal(text);
  const regulador = hasReguladorSignal(text);
  const energia = tokensOf(text).some((token) => token.startsWith("energia"));
  if (regulador && (nobreak || energia)) return true;
  if (nobreak || regulador) return true;
  return false;
}

export function parsePowerBackupKind(value: unknown): PowerBackupKind | null {
  const text = hardenText(value);
  if (!text) return null;
  if (text === "regulador" || text.startsWith("regulador")) return "regulador";
  if (text === "nobreak" || text === "no break" || packed(text) === "nobreak") {
    return "nobreak";
  }
  return null;
}

/**
 * El nombre manda. Si el nombre no dice el tipo, se lee descripción, sku y ficha.
 * Un no break con AVR sigue siendo no break. Una batería "para no break" no lo es.
 */
export function readPowerBackupKind(product: unknown): PowerBackupKind | null {
  const source = asNamedProduct(product);
  const name = String(source.name ?? "");
  if (isAccessoryProductName(name)) return null;
  const fromName = kindFromText(name, true);
  if (fromName) return fromName;
  return kindFromText(productCatalogText(source), false);
}

export function productMatchesPowerBackupKind(
  product: unknown,
  kind: PowerBackupKind,
): boolean {
  return readPowerBackupKind(product) === kind;
}

export function countProductsByPowerBackupKind(
  products: readonly unknown[],
  kind: PowerBackupKind,
): number {
  return products.reduce<number>(
    (count, product) => count + (productMatchesPowerBackupKind(product, kind) ? 1 : 0),
    0,
  );
}
