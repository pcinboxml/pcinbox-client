import ProductI from "@/app/interfaces/products/product.interface";
import {
  extractDdrGenerations,
  normalizeCaracteristicasRows,
} from "@/app/utils/memoryTypeFilters";
import { extractProcessorSockets } from "@/app/utils/motherboardFilters";
import { declaredRadiators, isLiquidCooler } from "./radiatorFit";

export type EntrySocket = "AM4" | "AM5" | "LGA1700";

const AM4_MODELS = ["5600xt", "5600x", "5600g", "5700g", "5700x", "5600", "5500", "5700"];
const AM5_MODELS = ["8500g", "8600g", "8400f"];
const LGA1700_MODELS = [
  "12100f",
  "12100",
  "12400f",
  "12400",
  "14100",
  "14400f",
  "14400",
];

const CHIPSETS: Record<EntrySocket, string[]> = {
  AM4: ["a520", "b550"],
  AM5: ["a620", "b650", "b840"],
  LGA1700: [],
};

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/** Nombre, descripción y cada característica por separado.
 *  El SKU no entra: puede ser un código inventado. */
function piecesOf(product: ProductI): string[] {
  const specs = normalizeCaracteristicasRows(product.caracteristicas).map(
    (row) => row.value,
  );
  return [product.name, product.description, ...specs]
    .map(normalizeText)
    .filter(Boolean);
}

function textOf(product: ProductI): string {
  return piecesOf(product).join(" ");
}

function hasModel(blob: string, model: string): boolean {
  const spaced = blob.replace(/[^a-z0-9]+/g, " ");
  const token = model.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return new RegExp(`(?:^|\\s)${token}(?:\\s|$)`).test(spaced);
}

function socketFromCpuModel(blob: string): EntrySocket | null {
  if (AM4_MODELS.some((model) => hasModel(blob, model))) return "AM4";
  if (AM5_MODELS.some((model) => hasModel(blob, model))) return "AM5";
  if (LGA1700_MODELS.some((model) => hasModel(blob, model))) return "LGA1700";
  return null;
}

function chipsetsIn(blob: string): EntrySocket[] {
  const found = new Set<EntrySocket>();
  for (const socket of Object.keys(CHIPSETS) as EntrySocket[]) {
    for (const code of CHIPSETS[socket]) {
      if (new RegExp(`(?:^|[^a-z0-9])${code}(?![0-9])`, "i").test(blob)) {
        found.add(socket);
      }
    }
  }
  return [...found];
}

function explicitSockets(blob: string): EntrySocket[] {
  const sockets = extractProcessorSockets(blob);
  const found = new Set<EntrySocket>();
  if (sockets.includes("AM5")) found.add("AM5");
  if (sockets.includes("AM4")) found.add("AM4");
  if (sockets.some((socket) => socket.replace(/\s+/g, "") === "LGA1700")) {
    found.add("LGA1700");
  }
  if (/(?:^|[^a-z0-9])s[\s-]*1700(?![a-z0-9])/.test(blob)) found.add("LGA1700");
  return [...found];
}

export function entryChipsetSocket(product: ProductI): EntrySocket | null {
  const found = chipsetsIn(textOf(product));
  return found.length === 1 ? found[0] : null;
}

export function detectEntrySocket(product: ProductI): EntrySocket | null {
  const blob = textOf(product);
  const found = new Set<EntrySocket>([...explicitSockets(blob), ...chipsetsIn(blob)]);
  if (found.size === 1) return [...found][0];
  if (found.size > 1) return null;
  return socketFromCpuModel(blob);
}

function allowsCpu(product: ProductI): boolean {
  return socketFromCpuModel(textOf(product)) != null;
}

function hasPhrase(blob: string, phrase: string): boolean {
  const spaced = ` ${blob.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()} `;
  const needle = ` ${phrase.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()} `;
  return spaced.includes(needle);
}

const COMPACT_BOARDS = [
  "a520mkv2",
  "a520ms2h",
  "a520mapro",
  "b550mapro",
  "b550mds3h",
  "a520mplus",
  "a620ambevo",
  "a620mds3h",
  "b840md2h",
];

function allowsMotherboard(product: ProductI): boolean {
  const parts = piecesOf(product);
  const phrases = [
    "a520m s2h",
    "a520m k v2",
    "a520m k",
    "a520m a pro",
    "a520m s",
    "a520m a",
    "a520m h",
    "a520m plus",
    "b550m a pro",
    "b550m k",
    "b550m a",
    "b550m p",
    "b550m ds3h",
    "a620m h",
    "a620am b",
    "a620m k",
    "b840m b",
    "b840m d2h",
    "b650m h",
    "a620m ds3h",
  ];
  if (parts.some((part) => phrases.some((phrase) => hasPhrase(part, phrase)))) {
    return true;
  }
  return parts.some((part) => {
    const code = part.replace(/[^a-z0-9]/g, "");
    return COMPACT_BOARDS.some((token) => code.includes(token));
  });
}

function statedGb(parts: string[]): number | null {
  for (const part of parts) {
    const match = part.match(/\b(\d+)\s*gb?\b/);
    if (!match) continue;
    const size = Number(match[1]);
    if (size >= 4 && size <= 32) return size;
  }
  return null;
}

function matchGpu(parts: string[], all: string[]): boolean | null {
  if (!parts.length) return null;
  const hit = (pattern: RegExp) => parts.filter((part) => pattern.test(part));

  const p3050 = hit(/rtx\s*3050/);
  if (p3050.length) {
    const cap = statedGb(p3050) ?? statedGb(all);
    return cap == null || cap === 6;
  }
  if (hit(/rx\s*7600/).some((part) => !/7600\s*xt/.test(part))) return true;
  if (hit(/rtx\s*5050/).length) return true;
  if (hit(/rtx\s*5060/).some((part) => !/5060\s*ti/.test(part))) return true;
  if (hit(/r(?:x)?\s*9050/).length) return true;

  const p9060 = hit(/rx\s*9060\s*xt/);
  if (p9060.length) {
    const cap = statedGb(p9060) ?? statedGb(all);
    return cap == null || cap === 16;
  }
  return null;
}

function allowsGpu(product: ProductI): boolean {
  const all = piecesOf(product);
  const identity = [product.name, product.description]
    .map(normalizeText)
    .filter(Boolean);
  const fromIdentity = matchGpu(identity, all);
  if (fromIdentity != null) return fromIdentity;
  const specs = all.filter((part) => !identity.includes(part));
  return matchGpu(specs, all) ?? false;
}

function allowsPsu(product: ProductI): boolean {
  const blob = textOf(product);
  if (/\b(800|850|900|1000|1200|1600)\s*w(?:atts?)?\b/.test(blob)) return false;
  if (!/\b(500|550|600|650|700|750)\s*w(?:atts?)?\b/.test(blob)) return false;
  if (/platinum|platino|titanium|titanio/.test(blob)) return false;
  if (/silver|plata/.test(blob) && !/bronze|bronce|gold|oro|blanco|white/.test(blob)) {
    return false;
  }
  if (/80\s*(?:\+|plus)|80plus/.test(blob)) {
    return /blanco|white|bronze|bronce|gold|oro/.test(blob);
  }
  return true;
}

function allowsCooler(product: ProductI): boolean {
  if (!isLiquidCooler(product)) return true;
  const sizes = declaredRadiators(product);
  if (!sizes.length) return true;
  return sizes.every((size) => size === 120 || size === 240);
}

function ramDdr(product: ProductI): string[] {
  return extractDdrGenerations(textOf(product)).filter(
    (ddr) => ddr === "DDR4" || ddr === "DDR5",
  );
}

export function entryRamPlatform(
  selected: Record<string, ProductI>,
): "DDR4" | "DDR5" | null {
  const sockets = [selected.procesador, selected.madre]
    .filter(Boolean)
    .map((product) => detectEntrySocket(product));
  if (sockets.includes("AM5")) return "DDR5";
  if (sockets.includes("AM4")) return "DDR4";
  const board = selected.madre;
  if (board) {
    const ddr = ramDdr(board);
    if (ddr.includes("DDR5") && !ddr.includes("DDR4")) return "DDR5";
    if (ddr.includes("DDR4") && !ddr.includes("DDR5")) return "DDR4";
  }
  return null;
}

function allowsRam(
  product: ProductI,
  selected: Record<string, ProductI>,
): boolean {
  const ddr = ramDdr(product);
  if (!ddr.length) return false;
  const required = entryRamPlatform(selected);
  if (required) return ddr.includes(required) && ddr.length === 1;
  return true;
}

export function matchesEntryLevel(
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): boolean {
  if (stepId === "procesador") return allowsCpu(product);
  if (stepId === "madre") return allowsMotherboard(product);
  if (stepId === "ram") return allowsRam(product, selected);
  if (stepId === "gpu") return allowsGpu(product);
  if (stepId === "cooling") return allowsCooler(product);
  if (stepId === "fuente") return allowsPsu(product);
  return true;
}

export function entrySelectionFits(
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  if (stepId === "procesador" || stepId === "madre") {
    const other = stepId === "procesador" ? selected.madre : selected.procesador;
    if (!other) return null;
    const next = detectEntrySocket(product);
    const current = detectEntrySocket(other);
    if (!next || !current) {
      return "No se pudo confirmar el socket. Tiene que coincidir con el de la otra pieza.";
    }
    if (next !== current) {
      return `Ese componente es ${next} y el otro es ${current}. Deben ser el mismo socket.`;
    }
  }

  if (stepId === "ram") {
    const required = entryRamPlatform({ ...selected, ram: product });
    const ddr = ramDdr(product);
    if (required && !ddr.includes(required)) {
      return `Para esta plataforma la memoria tiene que ser ${required}.`;
    }
  }

  return null;
}
