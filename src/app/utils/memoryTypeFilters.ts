import {
  parseProductCaracteristicas,
  safeJsonParse,
} from "./safeJsonParse";
import { hardenText } from "./looseMatch";

/** Label canónico en UI del sidebar. */
export const MEMORY_TYPE_PROP = "Tipo de memoria interna";

function normalizePropKey(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_./\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Acepta props similares, no solo el texto exacto:
 * - Tipo de memoria interna / Tipo de memoria / Memory type
 * - Tipo de RAM / RAM type / Tecnología de memoria / Memory technology
 * - Supported memory types / Memoria soportada
 */
export function isMemoryTypeProp(prop: unknown): boolean {
  const key = normalizePropKey(prop);
  if (!key) return false;

  if (
    key === "tipo de memoria interna" ||
    key === "tipo de memoria" ||
    key === "tipo memoria" ||
    key === "tipo memoria interna" ||
    key === "memory type" ||
    key === "internal memory type" ||
    key === "memory type internal" ||
    key === "tipo de ram" ||
    key === "tipo ram" ||
    key === "ram type" ||
    key === "tipo de memoria ram" ||
    key === "tipo memoria ram" ||
    key === "tecnologia de memoria" ||
    key === "tecnologia memoria" ||
    key === "memory technology" ||
    key === "memoria soportada" ||
    key === "memorias soportadas" ||
    key === "supported memory" ||
    key === "supported memory types" ||
    key === "supported memory type" ||
    key === "memory supported" ||
    key === "tipo de memoria soportada" ||
    key === "ram" ||
    key === "memoria" ||
    key === "memory"
  ) {
    return true;
  }

  const hasTipo =
    key.includes("tipo") ||
    key.includes("type") ||
    key.includes("tecnologia") ||
    key.includes("technology") ||
    key.includes("soportad") ||
    key.includes("supported");
  const hasMemoria =
    key.includes("memoria") ||
    key.includes("memory") ||
    /(^|\s)ram(\s|$)/.test(key);

  return hasTipo && hasMemoria;
}

/** Orden preferido: DDR3 → DDR4 → DDR5 → resto alfabético. */
function sortMemoryTypes(a: string, b: string): number {
  const rank = (value: string) => {
    const lp = value.toUpperCase().match(/^LPDDR(\d+)/);
    if (lp) return 100 + Number(lp[1]);
    const match = value.toUpperCase().match(/^DDR(\d+)/);
    return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b, "es", { sensitivity: "base" });
}

/**
 * Extrae generaciones de memoria de un value libre (proveedores varían el formato).
 *
 * Acepta:
 * - DDR4, DDR 5, ddr4-3200, DDR4 / DDR5
 * - PC4-25600 → DDR4, PC5-38400 → DDR5 (JEDEC)
 * - LPDDR4 / LP-DDR5 (generación distinta a DDR desktop)
 * - "4" o "5" solo NO se aceptan (ambiguo)
 */
export function extractDdrGenerations(value: unknown): string[] {
  let raw = String(value ?? "");
  if (!raw.trim()) return [];

  // HTML entities / NBSP frecuentes en feeds
  raw = `${raw} ${hardenText(raw)}`
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });

  const found = new Set<string>();
  const roman = raw.match(/ddr\s*(iii|ii|iv|v)(?![a-z0-9])/i);
  if (roman) {
    const generation = { ii: 2, iii: 3, iv: 4, v: 5 }[roman[1].toLowerCase()];
    if (generation) found.add(`DDR${generation}`);
  }

  // 1) LPDDR primero (si no, "lpddr4" matchearía como DDR4)
  const lpRe = /lp\s*-?\s*ddr\s*([0-9]{1,2})/gi;
  let match: RegExpExecArray | null;
  while ((match = lpRe.exec(raw)) !== null) {
    const gen = Number(match[1]);
    if (!Number.isFinite(gen) || gen < 1 || gen > 99) continue;
    found.add(`LPDDR${gen}`);
  }

  // Enmascarar LPDDR para no re-extraer como DDR
  const withoutLp = raw.replace(/lp\s*-?\s*ddr\s*[0-9]{1,2}/gi, " ");

  // 2) DDR clásico
  const ddrRe = /(?:^|[^a-z0-9])ddr[\s.\-_]*([0-9]{1,2})/gi;
  while ((match = ddrRe.exec(withoutLp)) !== null) {
    const gen = Number(match[1]);
    if (!Number.isFinite(gen) || gen < 1 || gen > 99) continue;
    found.add(`DDR${gen}`);
  }

  // 3) Código JEDEC PC4 / PC5 (módulos RAM)
  const pcRe = /(?:^|[^a-z0-9])pc\s*([45])(?:\s*[-_]?\s*\d+)?(?=[^a-z0-9]|$)/gi;
  while ((match = pcRe.exec(raw)) !== null) {
    found.add(`DDR${match[1]}`);
  }

  return [...found].sort(sortMemoryTypes);
}

/**
 * Form factor de módulo: SODIMM (laptop) vs DIMM (desktop).
 * Props/nombres típicos: "SO-DIMM", "SODIMM", "262-pin", "UDIMM", "DIMM".
 */
export function extractMemoryFormFactors(
  value: unknown,
): Array<"SODIMM" | "DIMM"> {
  const raw = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!raw.trim()) return [];

  const found = new Set<"SODIMM" | "DIMM">();

  if (
    /so\s*-?\s*dimm/.test(raw) ||
    /\bsodimm\b/.test(raw) ||
    /262\s*-?\s*pin/.test(raw) ||
    /260\s*-?\s*pin/.test(raw) ||
    /204\s*-?\s*pin/.test(raw)
  ) {
    found.add("SODIMM");
  }

  const withoutSo = raw
    .replace(/so\s*-?\s*dimm/g, " ")
    .replace(/\bsodimm\b/g, " ");

  if (
    /\budimm\b/.test(withoutSo) ||
    /\brdimm\b/.test(withoutSo) ||
    /\bdimm\b/.test(withoutSo) ||
    /288\s*-?\s*pin/.test(withoutSo) ||
    /284\s*-?\s*pin/.test(withoutSo) ||
    /240\s*-?\s*pin/.test(withoutSo)
  ) {
    found.add("DIMM");
  }

  return [...found];
}

type SpecRow = { prop?: string; value?: string };

const PROP_KEYS = [
  "prop",
  "Prop",
  "propiedad",
  "Propiedad",
  "name",
  "Name",
  "nombre",
  "Nombre",
  "key",
  "Key",
  "label",
  "Label",
  "atributo",
  "Atributo",
  "attribute",
  "Attribute",
  "titulo",
  "Titulo",
  "title",
  "Title",
  "campo",
  "Campo",
  "feature",
  "Feature",
  "spec",
  "Spec",
];

const VALUE_KEYS = [
  "value",
  "Value",
  "valor",
  "Valor",
  "val",
  "Val",
  "dato",
  "Dato",
  "contenido",
  "Contenido",
  "attributeValue",
  "AttributeValue",
  "text",
  "Text",
  "descripcion",
  "Descripcion",
  "description",
  "Description",
];

function pickField(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    if (row[key] == null) continue;
    const text = String(row[key]).trim();
    if (text) return text;
  }
  return "";
}

function rowFromUnknown(entry: unknown): SpecRow | null {
  if (entry == null) return null;

  if (typeof entry === "string" || typeof entry === "number") {
    const text = String(entry).trim();
    if (!text) return null;
    // "Tipo de memoria: DDR4" / "Memory type = DDR5"
    const split = text.split(/\s*[:=]\s*/);
    if (split.length >= 2) {
      return { prop: split[0], value: split.slice(1).join(":") };
    }
    return { prop: "", value: text };
  }

  if (Array.isArray(entry) && entry.length >= 2) {
    return {
      prop: String(entry[0] ?? ""),
      value: String(entry[1] ?? ""),
    };
  }

  if (typeof entry === "object") {
    const obj = entry as Record<string, unknown>;
    const prop = pickField(obj, PROP_KEYS);
    const value = pickField(obj, VALUE_KEYS);
    if (!prop && !value) return null;
    return { prop, value };
  }

  return null;
}

/**
 * Normaliza `caracteristicas` de cualquier proveedor a filas { prop, value }.
 * Tolera: JSON string, array, objeto mapa, double-encoded, keys en ES/EN.
 */
export function normalizeCaracteristicasRows(value: unknown): SpecRow[] {
  if (value == null || value === "") return [];

  let current: unknown = value;

  // Hasta 3 unwraps (string JSON anidado)
  for (let i = 0; i < 3; i++) {
    if (typeof current !== "string") break;
    const trimmed = current.trim();
    if (!trimmed) return [];
    if (
      !(
        (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
        (trimmed.startsWith("{") && trimmed.endsWith("}"))
      )
    ) {
      // Texto plano con DDR → una sola fila
      return [{ prop: "", value: trimmed }];
    }
    current = safeJsonParse<unknown>(trimmed, null);
  }

  if (current == null) return [];

  // Array canónico o lista de pares
  if (Array.isArray(current)) {
    // parseProductCaracteristicas path + extras
    const fromParser = parseProductCaracteristicas(current);
    const source = fromParser ?? current;
    const rows: SpecRow[] = [];
    for (const entry of source) {
      const row = rowFromUnknown(entry);
      if (row) rows.push(row);
    }
    return rows;
  }

  // Mapa { "Tipo de memoria": "DDR4", ... }
  if (typeof current === "object") {
    const obj = current as Record<string, unknown>;
    // ¿Ya parece una sola fila?
    const asRow = rowFromUnknown(obj);
    const keys = Object.keys(obj);
    const looksLikeSingleRow =
      asRow &&
      keys.some((k) => PROP_KEYS.includes(k) || VALUE_KEYS.includes(k)) &&
      keys.length <= 6;

    if (looksLikeSingleRow && (asRow.prop || asRow.value)) {
      return [asRow];
    }

    return keys.map((key) => ({
      prop: key,
      value: String(obj[key] ?? ""),
    }));
  }

  return [];
}

type MemoryProduct = {
  caracteristicas?: unknown;
  name?: string | null;
  description?: string | null;
  sku?: string | null;
};

function isProductLike(value: unknown): value is MemoryProduct {
  return (
    value != null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    ("caracteristicas" in value ||
      "name" in value ||
      "description" in value ||
      "sku" in value)
  );
}

/** Memorias RAM aunque el nombre traiga acentos, guiones, espacios o plural. */
export function isRamCategoryName(name: unknown): boolean {
  const tokens = hardenText(name).split(" ").filter(Boolean);
  return tokens.some(
    (token) =>
      token === "ram" ||
      token.startsWith("memoria") ||
      token.startsWith("memory"),
  );
}

function rememberMemoryType(byKey: Map<string, string>, label: string) {
  const text = label.trim();
  if (!text) return;
  const key = text.toLowerCase();
  if (!byKey.has(key)) byKey.set(key, text);
}

function memoryTypesFromRows(
  rows: Array<{ prop?: string; value?: string }>,
): string[] {
  const byKey = new Map<string, string>();
  for (const row of rows) {
    if (!isMemoryTypeProp(row.prop)) continue;
    for (const ddr of extractDdrGenerations(row.value)) {
      rememberMemoryType(byKey, ddr);
    }
  }
  return [...byKey.values()].sort(sortMemoryTypes);
}

/**
 * DDR de la ficha. Si el proveedor no trae esa prop, o el valor no es una
 * generación (TechSmart suele dejar la ficha vacía), se lee del nombre,
 * la descripción o el SKU.
 */
export function readProductMemoryTypes(source: unknown): string[] {
  const product: MemoryProduct = isProductLike(source)
    ? source
    : { caracteristicas: source };
  const rows = normalizeCaracteristicasRows(product.caracteristicas);
  const fromSpecs = memoryTypesFromRows(rows);
  const fromText = extractDdrGenerations(
    [
      product.name,
      product.description,
      product.sku,
      ...rows.flatMap((row) => [row.prop, row.value]),
    ]
      .filter(Boolean)
      .join(" "),
  );
  return [...new Set([...fromSpecs, ...fromText])].sort(sortMemoryTypes);
}

export function productMatchesMemoryType(
  source: unknown,
  memoryType: string,
): boolean {
  const needle = memoryType.toLowerCase().trim();
  if (!needle) return false;
  return readProductMemoryTypes(source).some(
    (ddr) => ddr.toLowerCase() === needle,
  );
}

/**
 * Tipos de memoria presentes en el listado.
 * Ej.: DDR3, DDR4, DDR5 — según ficha o título del producto.
 */
export function collectMemoryTypesFromProducts(
  products: unknown[],
): string[] {
  const byKey = new Map<string, string>();

  for (const item of products) {
    for (const ddr of readProductMemoryTypes(item)) {
      rememberMemoryType(byKey, ddr);
    }
  }

  return [...byKey.values()].sort(sortMemoryTypes);
}

export function countProductsByMemoryType(
  products: unknown[],
  memoryType: string,
): number {
  return products.filter((item) => productMatchesMemoryType(item, memoryType))
    .length;
}
