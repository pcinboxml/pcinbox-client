import { productCatalogText } from "./catalogText";
import { foldedIncludes, hardenText } from "./looseMatch";

export type ProcessorBrand = "INTEL" | "AMD";

type SpecProduct = {
  caracteristicas?: unknown;
  name?: string | null;
  description?: string | null;
  sku?: string | null;
  upc?: string | null;
  idProductExt?: string | null;
  nameMarca?: string | null;
};

function normalizePropKey(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_./\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function socketKey(value: string): string {
  return value.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function sortSockets(a: string, b: string): number {
  const rank = (value: string) => {
    const am = value.toUpperCase().match(/^AM(\d+)/);
    if (am) return 10 + Number(am[1]);
    const lga = value.toUpperCase().match(/^LGA\s*(\d+)/);
    if (lga) return 100 + Number(lga[1]);
    return 1000;
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b, "es", { sensitivity: "base" });
}

/** Tarjeta madre aunque venga como "Tarjetas-Madre", "MOTHER BOARD" o "placa base". */
export function isMotherboardCategoryName(name: unknown): boolean {
  const text = hardenText(name);
  if (!text) return false;
  return (
    foldedIncludes(name, "tarjeta madre") ||
    foldedIncludes(name, "motherboard") ||
    foldedIncludes(name, "mother board") ||
    foldedIncludes(name, "placa base") ||
    foldedIncludes(name, "mainboard") ||
    text.split(" ").includes("mobo")
  );
}

/** Procesadores aunque el nombre sea "CPU", "Processors" o "Procesadores". */
export function isProcessorCategoryName(name: unknown): boolean {
  const tokens = hardenText(name).split(" ").filter(Boolean);
  return tokens.some(
    (token) =>
      token === "cpu" ||
      token === "cpus" ||
      token.startsWith("procesador") ||
      token.startsWith("processor"),
  );
}

/**
 * Clave de marca de CPU, no solo "Fabricante de procesador".
 * Dicotech/Icecat, PCInbox y TechSmart no usan el mismo nombre.
 */
export function isProcessorBrandProp(prop: unknown): boolean {
  const key = normalizePropKey(prop);
  if (!key) return false;
  if (
    key.includes("compatible") ||
    key.includes("soportad") ||
    key.includes("supported") ||
    key.includes("ventilador") ||
    key.includes("cooler") ||
    key.includes("fan") ||
    key.includes("socket") ||
    key.includes("zocalo")
  ) {
    return false;
  }

  if (
    key === "fabricante de procesador" ||
    key === "fabricante del procesador" ||
    key === "fabricante procesador" ||
    key === "marca de procesador" ||
    key === "marca del procesador" ||
    key === "marca procesador" ||
    key === "marca de cpu" ||
    key === "marca del cpu" ||
    key === "marca cpu" ||
    key === "fabricante de cpu" ||
    key === "fabricante del cpu" ||
    key === "fabricante cpu" ||
    key === "cpu brand" ||
    key === "processor brand" ||
    key === "processor manufacturer" ||
    key === "cpu manufacturer" ||
    key === "marca" ||
    key === "brand" ||
    key === "fabricante" ||
    key === "manufacturer"
  ) {
    return true;
  }

  const hasRole =
    key.includes("fabricante") ||
    key.includes("marca") ||
    key.includes("manufacturer") ||
    key.includes("brand");
  const hasCpu =
    key.includes("procesador") ||
    key.includes("processor") ||
    /(^|\s)cpu(\s|$)/.test(key);

  return hasRole && hasCpu;
}

/** Clave de socket, no solo "Socket de procesador". */
export function isProcessorSocketProp(prop: unknown): boolean {
  const key = normalizePropKey(prop);
  if (!key) return false;
  if (
    key.includes("ventilador") ||
    key.includes("cooler") ||
    key.includes("fan") ||
    key.includes("conector") ||
    key.includes("header") ||
    key.includes("m 2") ||
    key.includes("m2")
  ) {
    return false;
  }

  if (
    key === "socket de procesador" ||
    key === "socket del procesador" ||
    key === "socket procesador" ||
    key === "socket de cpu" ||
    key === "socket del cpu" ||
    key === "socket cpu" ||
    key === "cpu socket" ||
    key === "processor socket" ||
    key === "socket" ||
    key === "zocalo" ||
    key === "zocalo de procesador" ||
    key === "zocalo del procesador" ||
    key === "zocalo procesador" ||
    key === "tipo de socket" ||
    key === "tipo de zocalo"
  ) {
    return true;
  }

  const hasSocket = key.includes("socket") || key.includes("zocalo");
  const hasCpu =
    key.includes("procesador") ||
    key.includes("processor") ||
    /(^|\s)cpu(\s|$)/.test(key);

  return hasSocket && hasCpu;
}

/** AM4, "Enchufe AM4", LGA1700, "SOCKET 1700" → etiqueta canónica. */
export function extractProcessorSockets(value: unknown): string[] {
  let raw = String(value ?? "");
  if (!raw.trim()) return [];

  raw = `${raw} ${hardenText(raw)}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/enchufe/gi, " ")
    .replace(/zocalo/gi, " socket ");

  const found = new Set<string>();
  let match: RegExpExecArray | null;

  // "AM4", "AM 4" y "SOCKETAM4" (TechSmart a veces no separa).
  // El lookbehind evita leer "AM4" dentro de otra palabra (p. ej. TEAM4).
  const amRe =
    /(?:(?<=SOCKET[\s.\-_]*)|(?<=^)|(?<=[^A-Z0-9]))AM[\s.\-_]*([345])(?![A-Z0-9])/gi;
  while ((match = amRe.exec(raw)) !== null) {
    found.add(`AM${match[1]}`);
  }

  if (/(?:^|[^A-Z0-9])TR\s*4(?![A-Z0-9])/i.test(raw)) found.add("TR4");
  if (/S?\s*TRX\s*4(?![A-Z0-9])/i.test(raw)) found.add("sTRX4");
  if (/(?:^|[^A-Z0-9])SP\s*3(?![A-Z0-9])/i.test(raw)) found.add("SP3");
  if (/(?:^|[^A-Z0-9])SP\s*5(?![A-Z0-9])/i.test(raw)) found.add("SP5");

  const lgaRe = /LGA[\s.\-_]*(\d{3,4})(?![A-Z0-9])/gi;
  while ((match = lgaRe.exec(raw)) !== null) {
    found.add(`LGA ${match[1]}`);
  }

  const socketNumRe = /SOCKET[\s.\-_]*(\d{3,4})(?![A-Z0-9])/gi;
  while ((match = socketNumRe.exec(raw)) !== null) {
    found.add(`LGA ${match[1]}`);
  }

  return [...found].sort(sortSockets);
}

export function extractProcessorBrand(value: unknown): ProcessorBrand | null {
  const key = normalizePropKey(value);
  if (!key) return null;
  const loose = (brand: string) =>
    new RegExp(`(?:^|[^a-z0-9])${brand}[a-z0-9]{0,2}(?![a-z0-9])`).test(key);
  const hasIntel = loose("intel");
  const hasAmd = loose("amd") || key.includes("ryzen");
  if (hasIntel && !hasAmd) return "INTEL";
  if (hasAmd && !hasIntel) return "AMD";
  return null;
}

function brandFromSockets(sockets: string[]): ProcessorBrand | null {
  const amd = sockets.some((socket) => /^(AM|TR|SP|sTRX)/i.test(socket));
  const intel = sockets.some((socket) => /^LGA/i.test(socket));
  if (amd && !intel) return "AMD";
  if (intel && !amd) return "INTEL";
  return null;
}

/** Sockets en cualquier ficha, nombre o clave. */
export function readProcessorSockets(product: SpecProduct): string[] {
  return extractProcessorSockets(productCatalogText(product));
}

/** Intel o AMD en cualquier ficha, aunque el mismo producto mencione las dos. */
export function readProcessorBrands(product: SpecProduct): ProcessorBrand[] {
  const text = productCatalogText(product);
  const found = new Set<ProcessorBrand>();
  const folded = hardenText(text);
  if (
    /(?:^|[^a-z0-9])intel(?:x|core)?(?![a-z])/.test(folded) ||
    /pentium|celeron|corei[3579]|core ultra/.test(folded)
  ) {
    found.add("INTEL");
  }
  if (
    /(?:^|[^a-z0-9])amd[a-z0-9]{0,2}(?![a-z0-9])/.test(folded) ||
    /ryzen|threadripper|epyc|athlon/.test(folded)
  ) {
    found.add("AMD");
  }
  const fromSocket = brandFromSockets(extractProcessorSockets(text));
  if (fromSocket) found.add(fromSocket);
  return [...found];
}

/**
 * Marca de la ficha. Si declara Intel y AMD a la vez, no elige una sola.
 */
export function readProcessorBrand(product: SpecProduct): ProcessorBrand | null {
  const brands = readProcessorBrands(product);
  return brands.length === 1 ? brands[0] : null;
}

export function productMatchesProcessorBrand(
  product: SpecProduct,
  brand: string,
): boolean {
  const needle = brand.trim().toUpperCase();
  if (needle !== "INTEL" && needle !== "AMD") return false;
  return readProcessorBrands(product).includes(needle);
}

export function productMatchesProcessorSocket(
  product: SpecProduct,
  socket: string,
): boolean {
  const needle = socketKey(socket);
  if (!needle) return false;
  return readProcessorSockets(product).some(
    (item) => socketKey(item) === needle,
  );
}

const BRAND_ORDER: ProcessorBrand[] = ["AMD", "INTEL"];

/** Marcas que de verdad aparecen en el listado. */
export function collectProcessorBrandsFromProducts(
  products: SpecProduct[],
): ProcessorBrand[] {
  const found = new Set<ProcessorBrand>();
  for (const product of products) {
    for (const brand of readProcessorBrands(product)) found.add(brand);
  }
  return BRAND_ORDER.filter((brand) => found.has(brand));
}

/** Sockets que de verdad aparecen en el listado. */
export function collectProcessorSocketsFromProducts(
  products: SpecProduct[],
): string[] {
  const byKey = new Map<string, string>();
  for (const product of products) {
    for (const socket of readProcessorSockets(product)) {
      const key = socketKey(socket);
      if (!byKey.has(key)) byKey.set(key, socket);
    }
  }
  return [...byKey.values()].sort(sortSockets);
}

export function countProductsByProcessorBrand(
  products: SpecProduct[],
  brand: string,
): number {
  return products.filter((product) =>
    productMatchesProcessorBrand(product, brand),
  ).length;
}

export function countProductsByProcessorSocket(
  products: SpecProduct[],
  socket: string,
): number {
  return products.filter((product) =>
    productMatchesProcessorSocket(product, socket),
  ).length;
}
