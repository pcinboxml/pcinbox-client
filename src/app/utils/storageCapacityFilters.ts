import { productCatalogText } from "./catalogText";
import { hardenText } from "./looseMatch";
import { normalizeCaracteristicasRows } from "./memoryTypeFilters";

/** Capacidad canónica: GB internos + etiqueta de UI. */
export type StorageCapacity = {
  /** GB enteros (1 TB → 1024). */
  gb: number;
  /** Ej.: "512 GB", "1 TB". */
  label: string;
};

const TB_IN_GB = 1024;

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
 * Props de ficha que suelen traer el tamaño (disco o módulo RAM).
 * Si el proveedor no usa estas claves, igual se lee del texto libre.
 */
export function isStorageCapacityProp(prop: unknown): boolean {
  const key = normalizePropKey(prop);
  if (!key) return false;

  if (
    key === "capacidad" ||
    key === "capacity" ||
    key === "almacenamiento" ||
    key === "storage" ||
    key === "storage capacity" ||
    key === "capacidad de almacenamiento" ||
    key === "capacidad almacenamiento" ||
    key === "capacidad del disco" ||
    key === "capacidad disco" ||
    key === "disk capacity" ||
    key === "drive capacity" ||
    key === "tamano" ||
    key === "tamaño" ||
    key === "size" ||
    key === "capacidad ssd" ||
    key === "capacidad hdd" ||
    key === "ssd capacity" ||
    key === "hdd capacity" ||
    key === "capacidad de memoria" ||
    key === "capacidad memoria" ||
    key === "capacidad ram" ||
    key === "memory size" ||
    key === "memory capacity" ||
    key === "ram capacity" ||
    key === "ram size" ||
    key === "module size" ||
    key === "densidad de memoria" ||
    key === "tamano de memoria" ||
    key === "tamaño de memoria"
  ) {
    return true;
  }

  const hasCapacidad =
    key.includes("capacidad") ||
    key.includes("capacity") ||
    key.includes("almacenamiento") ||
    key.includes("storage") ||
    ((key.includes("memoria") || key.includes("memory") || key.includes("ram")) &&
      (key.includes("tamano") ||
        key.includes("tamaño") ||
        key.includes("size") ||
        key.includes("densidad")));
  const looksLikeSpeed =
    key.includes("velocidad") ||
    key.includes("speed") ||
    key.includes("transfer") ||
    key.includes("lectura") ||
    key.includes("escritura") ||
    key.includes("read") ||
    key.includes("write") ||
    key.includes("frecuencia") ||
    key.includes("frequency") ||
    key.includes("mhz");

  return hasCapacidad && !looksLikeSpeed;
}

function parseAmount(raw: string): number | null {
  const normalized = raw.replace(",", ".").trim();
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

function labelForGb(gb: number): string {
  if (gb >= TB_IN_GB && gb % TB_IN_GB === 0) {
    return `${gb / TB_IN_GB} TB`;
  }
  return `${gb} GB`;
}

function capacityFromAmount(amount: number, unit: "gb" | "tb"): StorageCapacity | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const gb =
    unit === "tb"
      ? Math.round(amount * TB_IN_GB)
      : Math.round(amount);
  if (gb < 1 || gb > 1_000_000) return null;
  // RAM desde 4 GB; discos suelen ser mayores. Gb/s ya se filtra por sufijo.
  if (unit === "gb" && gb < 4) return null;
  return { gb, label: labelForGb(gb) };
}

/**
 * ¿La coincidencia GB/TB es velocidad o interfaz, no capacidad?
 * Tras hardenText, "6Gb/s" → "6gb s"; "6Gbps" → "6gbps".
 * No confundir con "SSD" / "SATA" (empiezan con S).
 */
function isSpeedOrRateSuffix(rest: string): boolean {
  const next = rest.trimStart().toLowerCase();
  if (!next) return false;
  if (next.startsWith("/s")) return true;
  if (/^per\s*s/.test(next)) return true;
  // "6gb s" / "6gb ps" / "6gb it" (harden de Gb/s, Gbps, Gbit)
  if (/^s(?:\s|$)/.test(next)) return true;
  if (/^ps(?:\s|$)/.test(next)) return true;
  if (/^its?(?:\s|$)/.test(next)) return true;
  if (/^hz(?:\s|$)/.test(next)) return true;
  return false;
}

/**
 * Extrae capacidades de un texto libre del proveedor.
 * Acepta: 512GB, 512 GB, 1TB, 1 TB, 1.0TB, 480 GigaBytes.
 * Omite: 6Gb/s, 6Gbps, Gen4, USB 3.0.
 */
export function extractStorageCapacities(value: unknown): StorageCapacity[] {
  const raw = String(value ?? "");
  if (!raw.trim()) return [];

  const byGb = new Map<number, StorageCapacity>();
  const remember = (capacity: StorageCapacity | null) => {
    if (!capacity) return;
    if (!byGb.has(capacity.gb)) byGb.set(capacity.gb, capacity);
  };

  // Unidad escrita + número (con o sin espacio). Evita Gb/s y Gbps.
  const unitRe =
    /(\d+(?:[.,]\d+)?)\s*(t\s*b|tera\s*bytes?|g\s*b|giga\s*bytes?)(?![a-z])/gi;
  let match: RegExpExecArray | null;
  while ((match = unitRe.exec(raw)) !== null) {
    const amount = parseAmount(match[1]);
    if (amount == null) continue;
    const unitToken = match[2].replace(/\s+/g, "").toLowerCase();
    const isTb = unitToken.startsWith("t") || unitToken.startsWith("tera");
    const after = raw.slice(match.index + match[0].length);
    if (!isTb && isSpeedOrRateSuffix(after)) continue;
    // Tras "GB" a veces viene "/s" sin letra: "6GB/s"
    if (!isTb && /^\s*\/\s*s\b/i.test(after)) continue;
    remember(capacityFromAmount(amount, isTb ? "tb" : "gb"));
  }

  // Texto ya endurecido (sin puntuación): "ssd 1tb nvme", "disco 480gb"
  const hardened = hardenText(raw);
  if (hardened) {
    const hardRe = /\b(\d+(?:[.,]\d+)?)(tb|terabytes?|gb|gigabytes?)\b/gi;
    while ((match = hardRe.exec(hardened)) !== null) {
      const amount = parseAmount(match[1]);
      if (amount == null) continue;
      const unitToken = match[2].toLowerCase();
      const isTb = unitToken.startsWith("t");
      const after = hardened.slice(match.index + match[0].length);
      if (!isTb && isSpeedOrRateSuffix(after)) continue;
      remember(capacityFromAmount(amount, isTb ? "tb" : "gb"));
    }
  }

  return [...byGb.values()].sort((a, b) => a.gb - b.gb);
}

/** Categoría Almacenamiento (acentos, plural, guiones). */
export function isStorageCategoryName(name: unknown): boolean {
  const tokens = hardenText(name).split(" ").filter(Boolean);
  return tokens.some(
    (token) =>
      token.startsWith("almacenamiento") ||
      token === "almacenamientos" ||
      token === "storage" ||
      token === "storages",
  );
}

/**
 * Categorías donde aplica el filtro Capacidad (GB): Almacenamiento y Memoria RAM.
 * RAM se detecta aquí para no acoplar este util a memoryTypeFilters.
 */
export function isCapacityFilterCategoryName(name: unknown): boolean {
  if (isStorageCategoryName(name)) return true;
  const tokens = hardenText(name).split(" ").filter(Boolean);
  return tokens.some(
    (token) =>
      token === "ram" ||
      token.startsWith("memoria") ||
      token.startsWith("memory"),
  );
}

function capacitiesFromRows(
  rows: Array<{ prop?: string; value?: string }>,
): StorageCapacity[] {
  const byGb = new Map<number, StorageCapacity>();
  for (const row of rows) {
    if (!isStorageCapacityProp(row.prop)) continue;
    for (const capacity of extractStorageCapacities(row.value)) {
      if (!byGb.has(capacity.gb)) byGb.set(capacity.gb, capacity);
    }
  }
  return [...byGb.values()].sort((a, b) => a.gb - b.gb);
}

/**
 * Capacidad del producto: primero ficha (prop Capacidad), si no hay,
 * name / description / SKU / resto de la ficha.
 */
export function readProductStorageCapacities(source: unknown): StorageCapacity[] {
  const product = asNamedProduct(source);
  const rows = normalizeCaracteristicasRows(product.caracteristicas);
  const fromSpecs = capacitiesFromRows(rows);
  if (fromSpecs.length > 0) return fromSpecs;

  return extractStorageCapacities(productCatalogText(product));
}

export function productMatchesStorageCapacity(
  source: unknown,
  capacityGb: number,
): boolean {
  if (!Number.isFinite(capacityGb) || capacityGb <= 0) return false;
  return readProductStorageCapacities(source).some(
    (capacity) => capacity.gb === capacityGb,
  );
}

/** Capacidades presentes en el listado (solo las detectables). */
export function collectStorageCapacitiesFromProducts(
  products: readonly unknown[],
): StorageCapacity[] {
  const byGb = new Map<number, StorageCapacity>();
  for (const item of products) {
    for (const capacity of readProductStorageCapacities(item)) {
      if (!byGb.has(capacity.gb)) byGb.set(capacity.gb, capacity);
    }
  }
  return [...byGb.values()].sort((a, b) => a.gb - b.gb);
}

export function countProductsByStorageCapacity(
  products: readonly unknown[],
  capacityGb: number,
): number {
  return products.reduce<number>(
    (count, product) =>
      count + (productMatchesStorageCapacity(product, capacityGb) ? 1 : 0),
    0,
  );
}

/** Lee `capacidadGb` de la URL. */
export function parseStorageCapacityGb(value: unknown): number | null {
  if (value == null || value === "") return null;
  const text = String(value).trim().toLowerCase();
  if (!text) return null;

  const asNumber = Number(text);
  if (Number.isFinite(asNumber) && asNumber > 0) {
    return Math.round(asNumber);
  }

  const fromLabel = extractStorageCapacities(text);
  return fromLabel[0]?.gb ?? null;
}
