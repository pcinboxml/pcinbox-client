import { normalizeCaracteristicasRows } from "@/app/utils/memoryTypeFilters";

const RADIATOR_SIZES = [120, 140, 240, 280, 360, 420, 480] as const;
type RadiatorSize = (typeof RADIATOR_SIZES)[number];

const FAMILY_120: RadiatorSize[] = [120, 240, 360, 480];
const FAMILY_140: RadiatorSize[] = [140, 280, 420];

const SIZE_SRC = "120|140|240|280|360|420|480";
const SIZE_RE = new RegExp(`\\b(${SIZE_SRC})\\b`, "g");

const SKIP_KEYS = new Set([
  "imageurl",
  "image_url",
  "reviews",
  "product_stock",
  "starcounts",
  "starpercentages",
  "price",
  "stock",
  "quantity",
  "rating",
  "averagerating",
  "reviewscount",
  "idproduct",
  "categoryid",
  "providerid",
  "createdat",
  "updatedat",
  "storeid",
  "warrantymonths",
  "warrantymode",
  "active",
  "ispc",
  "linetotal",
  "licensetype",
  "branchid",
  "idproductstock",
  "productid",
  "idreview",
  "idbranche",
]);

type MeasureProduct = {
  name?: unknown;
  sku?: unknown;
  description?: unknown;
  upc?: unknown;
  idProductExt?: unknown;
  nameMarca?: unknown;
  caracteristicas?: unknown;
};

type PullOptions = {
  inferPacks: boolean;
  expandHasta: boolean;
};

function isRadiatorSize(value: number): value is RadiatorSize {
  return (RADIATOR_SIZES as readonly number[]).includes(value);
}

function uniqueSizes(values: Iterable<number>): RadiatorSize[] {
  return [...new Set(values)].filter(isRadiatorSize).sort((a, b) => a - b);
}

/** Minúsculas, sin acentos, y con la unidad pegada de una sola forma. */
export function softenMeasureText(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\u339c/g, " mm ")
    .replace(/milimetros?|milimetres?|millimeters?|millimetres?/g, " mm ")
    .replace(/centimetros?|centimeters?/g, " cm ")
    .replace(/m\s*\.\s*m\s*\.?/g, " mm ")
    .replace(/(\d)\s*x\s*(\d)/g, "$1x$2")
    .replace(/[^a-z0-9/x.+]+/g, " ")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

function prepare(value: unknown): string {
  return softenMeasureText(value)
    .replace(/\bliquid metal\b/g, " ")
    .replace(/\bmetal liquido\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function measurementText(product: MeasureProduct): string {
  const chunks: string[] = [];
  const walk = (value: unknown, key: string, depth: number) => {
    if (value == null || depth > 6) return;
    if (key && SKIP_KEYS.has(key.toLowerCase())) return;
    if (typeof value === "string") {
      if (key) chunks.push(key);
      chunks.push(value);
      return;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      if (
        /radiad|largo|longitud|length|dimension|tamano|size|cooler|ventilad|fan|soporte|clearance/.test(
          key.toLowerCase(),
        )
      ) {
        chunks.push(key, String(value));
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item, key, depth + 1);
      return;
    }
    if (typeof value === "object") {
      for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
        walk(child, childKey, depth + 1);
      }
    }
  };
  walk(product, "", 0);
  return chunks.join(" ");
}

function hasAioModel(text: string): boolean {
  return text.split(" ").some((token) =>
    /^(?:aio|ml|lc|rl|pl)(?:120|140|240|280|360|420|480)(?:mm|rgb|argb)?$/.test(token),
  );
}

function isLiquidPrepared(text: string): boolean {
  if (
    /watercooling|water cooling|refrigeracion liquida|enfriamiento liquido|all in one/.test(
      text,
    )
  ) {
    return true;
  }
  if (hasAioModel(text)) return true;
  if (/\b(no|sin)\s+(?:es\s+)?liquid/.test(text)) return false;
  if (/\b(air cooler|enfriamiento por aire|disipador de aire|cooler de aire)\b/.test(text)) {
    return false;
  }
  return /\b(?:liquid[oa]?|aio\d*)\b/.test(text);
}

function looksLikeCase(text: string): boolean {
  return /\bgabinetes?\b|\bchasis\b|\bchassis\b|\bpc case\b|\bcomputer case\b/.test(text);
}

function isCoolerName(text: string): boolean {
  return (
    hasAioModel(text) ||
    /\b(disipador|cooler|enfriamiento|heatsink|aio|watercooling|refrigeracion)\b/.test(text)
  );
}

function stripFanPhrases(text: string): string {
  return text
    .replace(/\b(?:120|140)\s*mm\s*x\s*(?:120|140)\s*mm\b/g, " ")
    .replace(
      /\b(?:ventiladores?|fans?)\b(?:\s+(?!radiad\w*|aio\b|liquid\w*|water\b)[a-z0-9/]+){0,6}\s+(?:\d+x)?(?:120|140|12|14)\s*(?:mm|cm)?/g,
      " ",
    )
    .replace(
      /\b(?:\d+x)?(?:120|140|12|14)\s*(?:mm|cm)\s*(?:ventiladores?|fans?)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function expandHasta(max: number): RadiatorSize[] {
  const family = FAMILY_120.includes(max as RadiatorSize)
    ? FAMILY_120
    : FAMILY_140.includes(max as RadiatorSize)
      ? FAMILY_140
      : [];
  return family.filter((size) => size <= max);
}

function pullSizes(fragment: string, options: PullOptions): RadiatorSize[] {
  const found = new Set<number>();
  const text = fragment;

  if (options.expandHasta) {
    const hasta =
      /(?:hasta|maximo|maxima|up to|upto|max)\s+(?:de\s+)?(?:un\s+)?(?:radiador\s+)?(?:de\s+)?(120|140|240|280|360|420|480)\s*mm/g;
    for (const match of text.matchAll(hasta)) {
      for (const size of expandHasta(Number(match[1]))) found.add(size);
    }
    const hastaCm =
      /(?:hasta|maximo|maxima|up to|upto|max)\s+(?:de\s+)?(12|14|24|28|36|42|48)\s*cm/g;
    for (const match of text.matchAll(hastaCm)) {
      for (const size of expandHasta(Number(match[1]) * 10)) found.add(size);
    }
  }

  const lists = new RegExp(
    `\\b((?:(?:${SIZE_SRC})\\s*[/]\\s*)+(?:${SIZE_SRC}))\\s*mm`,
    "g",
  );
  for (const match of text.matchAll(lists)) {
    for (const piece of match[1].matchAll(SIZE_RE)) found.add(Number(piece[1]));
  }

  const words = new RegExp(
    `\\b((?:(?:${SIZE_SRC})\\s+(?:o\\s+|y\\s+)?){1,6})mm`,
    "g",
  );
  for (const match of text.matchAll(words)) {
    for (const piece of match[1].matchAll(SIZE_RE)) found.add(Number(piece[1]));
  }

  for (const match of text.matchAll(
    new RegExp(`\\b(${SIZE_SRC})\\s*mm\\b`, "g"),
  )) {
    found.add(Number(match[1]));
  }

  for (const match of text.matchAll(/\b(12|14|24|28|36|42|48)\s*cm\b/g)) {
    found.add(Number(match[1]) * 10);
  }

  for (const match of text.matchAll(
    new RegExp(
      `\\bradiador(?:es)?\\s+(?:(?:de|frontal|superior|trasero|top|front|rear)\\s+)*(${SIZE_SRC})\\b(?!\\s*(?:w|watts?|mhz|gb|ghz))`,
      "g",
    ),
  )) {
    found.add(Number(match[1]));
  }

  if (options.inferPacks) {
    for (const match of text.matchAll(/\b([1-4])x(120|140)\b/g)) {
      found.add(Number(match[1]) * Number(match[2]));
    }
  }

  return uniqueSizes(found);
}

function pullFromRadiatorWindows(text: string, options: PullOptions): RadiatorSize[] {
  const context =
    /radiador(?:es)?|radiators?|refrigeracion liquida|enfriamiento liquido|water cooling|watercooling|all in one|aio\d*|liquid[oa]?/g;
  const found = new Set<number>();
  for (const match of text.matchAll(context)) {
    const start = Math.max(0, match.index - 80);
    const end = Math.min(text.length, match.index + match[0].length + 160);
    for (const size of pullSizes(text.slice(start, end), options)) found.add(size);
  }
  return uniqueSizes(found);
}

function implyMillimeters(value: string): string {
  if (/\b(?:mm|cm)\b/.test(value)) return value;
  if (new RegExp(SIZE_SRC).test(value)) return `${value} mm`;
  return value;
}

function sizesFromSpecLabels(product: MeasureProduct, options: PullOptions): RadiatorSize[] {
  const found = new Set<number>();
  for (const row of normalizeCaracteristicasRows(product.caracteristicas)) {
    const key = prepare(row.prop);
    const value = prepare(row.value);
    if (!/radiad|aio|liquid|water cooling|enfriamiento liquido|refrigeracion liquida/.test(key)) {
      continue;
    }
    for (const size of pullSizes(`${key} ${implyMillimeters(value)}`, options)) {
      found.add(size);
    }
  }
  return uniqueSizes(found);
}

function sizesFromIdentity(name: string): RadiatorSize[] {
  const clean = stripFanPhrases(name);
  const found = new Set<number>(pullSizes(clean, { inferPacks: true, expandHasta: false }));
  for (const token of clean.split(" ")) {
    const model = token.match(
      /^(?:aio|ml|lc|rl|pl)?(120|140|240|280|360|420|480)(?:mm|rgb|argb)?$/,
    );
    if (model) found.add(Number(model[1]));
  }
  return uniqueSizes(found);
}

function identityText(product: MeasureProduct): string {
  return prepare([product.name, product.sku, product.idProductExt].map((value) => String(value ?? "")).join(" "));
}

export function isLiquidCooler(product: MeasureProduct): boolean {
  const name = identityText(product);
  const full = prepare(measurementText(product));
  if (looksLikeCase(name)) return false;
  return isLiquidPrepared(name) || hasAioModel(name) || (isCoolerName(name) && isLiquidPrepared(full));
}

/** Tamaños de radiador escritos en el producto. Vacío si nadie los declaró. */
export function declaredRadiators(product: MeasureProduct): RadiatorSize[] {
  const name = identityText(product);
  const full = prepare(measurementText(product));
  const liquid =
    !looksLikeCase(name) &&
    (isLiquidPrepared(name) || hasAioModel(name) || (isCoolerName(name) && isLiquidPrepared(full)));

  if (liquid) {
    const identity = sizesFromIdentity(name);
    if (identity.length) return identity;
    const labeled = sizesFromSpecLabels(product, { inferPacks: true, expandHasta: false });
    if (labeled.length) return labeled;
    const windows = pullFromRadiatorWindows(stripFanPhrases(full), {
      inferPacks: true,
      expandHasta: false,
    });
    if (windows.length) return windows;
    return pullSizes(stripFanPhrases(full), { inferPacks: true, expandHasta: false });
  }

  if (!looksLikeCase(name) && isCoolerName(name)) return [];

  const supportOptions = { inferPacks: true, expandHasta: true };
  return uniqueSizes([
    ...sizesFromSpecLabels(product, supportOptions),
    ...pullFromRadiatorWindows(stripFanPhrases(full), supportOptions),
  ]);
}
