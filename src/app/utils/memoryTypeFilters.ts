import { parseProductCaracteristicas } from "@/app/utils/safeJsonParse";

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
 * - Tipo de memoria interna
 * - Tipo de memoria
 * - Tipo memoria
 * - Memory type / Memory type internal
 * - Tipo de RAM / Tipo RAM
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
    key === "tipo memoria ram"
  ) {
    return true;
  }

  // Heurística: contiene "memoria" o "ram" + "tipo"/"type"
  const hasTipo = key.includes("tipo") || key.includes("type");
  const hasMemoria =
    key.includes("memoria") ||
    key.includes("memory") ||
    /(^|\s)ram(\s|$)/.test(key);

  return hasTipo && hasMemoria;
}

export function productMatchesMemoryType(
  caracteristicas: unknown,
  memoryType: string,
): boolean {
  const needle = memoryType.toLowerCase().trim();
  if (!needle) return false;

  const caract = parseProductCaracteristicas(caracteristicas);
  if (!Array.isArray(caract)) return false;

  return caract.some(
    (c) =>
      isMemoryTypeProp(c.prop) &&
      String(c.value ?? "").toLowerCase().trim() === needle,
  );
}

/** Orden preferido: DDR3 → DDR4 → DDR5 → resto alfabético. */
function sortMemoryTypes(a: string, b: string): number {
  const rank = (value: string) => {
    const match = value.toUpperCase().match(/^DDR(\d+)/);
    return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b, "es", { sensitivity: "base" });
}

/**
 * Tipos de memoria presentes en el listado (prop flexible).
 * Ej.: DDR3, DDR4, DDR5 — dinámico según productos dados de alta.
 */
export function collectMemoryTypesFromProducts(
  products: Array<{ caracteristicas?: unknown }>,
): string[] {
  const byKey = new Map<string, string>();

  for (const item of products) {
    const caract = parseProductCaracteristicas(item.caracteristicas);
    if (!Array.isArray(caract)) continue;

    for (const row of caract) {
      if (!isMemoryTypeProp(row.prop)) continue;
      const raw = String(row.value ?? "").trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, raw);
    }
  }

  return [...byKey.values()].sort(sortMemoryTypes);
}

export function countProductsByMemoryType(
  products: Array<{ caracteristicas?: unknown }>,
  memoryType: string,
): number {
  return products.filter((item) =>
    productMatchesMemoryType(item.caracteristicas, memoryType),
  ).length;
}
