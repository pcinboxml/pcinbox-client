import ProductI from "@/app/interfaces/products/product.interface";
import {
  extractDdrGenerations,
  normalizeCaracteristicasRows,
} from "@/app/utils/memoryTypeFilters";
import { extractProcessorSockets } from "@/app/utils/motherboardFilters";
import { declaredRadiators, isLiquidCooler } from "./radiatorFit";

export type ProSocket = "AM4" | "AM5" | "LGA1700" | "LGA1851";

const AM5_MODELS = [
  "9950x3d2",
  "9950x3d",
  "9900x3d",
  "9850x3d",
  "9800x3d",
  "7800x3d",
  "9950x",
  "9900x",
  "9700x",
  "9700",
];
const LGA1700_MODELS = [
  "14900ks",
  "14900kf",
  "14700kf",
  "13900kf",
  "13700kf",
  "14900k",
  "14700k",
  "13900k",
  "13700k",
  "14900f",
  "14700f",
  "13900f",
  "13700f",
  "14900",
  "14700",
  "13900",
  "13700",
];
const ULTRA7_MODELS = ["265kf", "265k", "265"];
const ULTRA9_MODELS = ["285kf", "285k"];

const CHIPSETS: Record<ProSocket, string[]> = {
  AM4: ["b550", "x570"],
  AM5: ["b650", "b840", "b850", "x670", "x870"],
  LGA1700: ["b760", "b660", "z690", "z790"],
  LGA1851: ["b860", "z890"],
};

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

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

function spaced(blob: string): string {
  return blob.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function hasModel(blob: string, model: string): boolean {
  return new RegExp(`(?:^|\\s)${model}(?:\\s|$)`).test(spaced(blob));
}

function hasUltra(blob: string, generation: "7" | "9", model: string): boolean {
  return new RegExp(`ultra\\s*${generation}\\s*${model}(?:\\s|$)`).test(spaced(blob));
}

function socketFromCpuModel(blob: string): ProSocket | null {
  if (AM5_MODELS.some((model) => hasModel(blob, model))) return "AM5";
  if (LGA1700_MODELS.some((model) => hasModel(blob, model))) return "LGA1700";
  if (ULTRA7_MODELS.some((model) => hasUltra(blob, "7", model))) return "LGA1851";
  if (ULTRA9_MODELS.some((model) => hasUltra(blob, "9", model))) return "LGA1851";
  return null;
}

function chipsetsIn(blob: string): ProSocket[] {
  const found = new Set<ProSocket>();
  for (const socket of Object.keys(CHIPSETS) as ProSocket[]) {
    for (const code of CHIPSETS[socket]) {
      if (new RegExp(`(?:^|[^a-z0-9])${code}(?![0-9])`, "i").test(blob)) {
        found.add(socket);
      }
    }
  }
  return [...found];
}

function explicitSockets(blob: string): ProSocket[] {
  const sockets = extractProcessorSockets(blob);
  const found = new Set<ProSocket>();
  if (sockets.includes("AM5")) found.add("AM5");
  if (sockets.includes("AM4")) found.add("AM4");
  if (sockets.some((socket) => socket.replace(/\s+/g, "") === "LGA1851")) found.add("LGA1851");
  if (sockets.some((socket) => socket.replace(/\s+/g, "") === "LGA1700")) found.add("LGA1700");
  if (/(?:^|[^a-z0-9])s[\s-]*1851(?![a-z0-9])/.test(blob)) found.add("LGA1851");
  if (/(?:^|[^a-z0-9])s[\s-]*1700(?![a-z0-9])/.test(blob)) found.add("LGA1700");
  return [...found];
}

export function proChipsetSocket(product: ProductI): ProSocket | null {
  const found = chipsetsIn(textOf(product));
  return found.length === 1 ? found[0] : null;
}

export function detectProSocket(product: ProductI): ProSocket | null {
  const blob = textOf(product);
  const found = new Set<ProSocket>([...explicitSockets(blob), ...chipsetsIn(blob)]);
  if (found.size === 1) return [...found][0];
  if (found.size > 1) return null;
  return socketFromCpuModel(blob);
}

function allowsCpu(product: ProductI): boolean {
  return socketFromCpuModel(textOf(product)) != null;
}

function allowsMotherboard(product: ProductI): boolean {
  return chipsetsIn(textOf(product)).length > 0;
}

function gpuVerdict(part: string): boolean | null {
  const text = part.replace(/[^a-z0-9]+/g, " ");
  if (/rtx\s*5070(?!\d)|rtx\s*5080(?!\d)|rtx\s*5090(?!\d)/.test(text)) return true;
  if (/rx\s*7600/.test(text)) return !/7600\s*xt/.test(text);
  if (/rx\s*7700/.test(text)) return !/7700\s*xt/.test(text);
  if (/rx\s*7800\s*xtx/.test(text)) return false;
  if (/rx\s*7800/.test(text)) return true;
  if (/rx\s*7900\s*xt/.test(text)) return true;
  if (/r(?:x)?\s*9050/.test(text)) return true;
  if (/rx\s*9060|rx\s*9070/.test(text)) return true;
  if (/rtx\s*\d{4}|rx\s*\d{4}/.test(text)) return false;
  return null;
}

function matchGpu(parts: string[]): boolean | null {
  if (!parts.length) return null;
  let rejected = false;
  for (const part of parts) {
    const verdict = gpuVerdict(part);
    if (verdict === true) return true;
    if (verdict === false) rejected = true;
  }
  return rejected ? false : null;
}

function allowsGpu(product: ProductI): boolean {
  const name = [product.name].map(normalizeText).filter(Boolean);
  const fromName = matchGpu(name);
  if (fromName != null) return fromName;
  const description = [product.description].map(normalizeText).filter(Boolean);
  const fromDescription = matchGpu(description);
  if (fromDescription != null) return fromDescription;
  const identity = new Set([...name, ...description]);
  const specs = piecesOf(product).filter((part) => !identity.has(part));
  return matchGpu(specs) ?? false;
}

function allowsPsu(product: ProductI): boolean {
  const blob = textOf(product).replace(/(\d)[.,](\d{3})\b/g, "$1$2");
  const watts = [...blob.matchAll(/\b(\d{3,4})\s*w(?:atts?)?\b/g)]
    .map((match) => Number(match[1]))
    .filter((watt) => watt >= 300 && watt <= 2000);
  if (!watts.length) return false;
  const top = Math.max(...watts);
  return top >= 850 && top <= 1600;
}

function statedCoolerSizes(name: string): number[] {
  return [...name.matchAll(/\b(120|140|240|280|360|420|480)(?:\s*mm)?\b/g)].map(
    (match) => Number(match[1]),
  );
}

function allowsCooler(product: ProductI): boolean {
  const name = normalizeText(
    `${product.name ?? ""} ${product.description ?? ""}`,
  );
  if (/\bbracket\b|actualizacion de socket|kit de montaje/.test(name)) return false;
  if (isLiquidCooler(product)) {
    const explicit = statedCoolerSizes(name);
    const sizes = explicit.length ? explicit : declaredRadiators(product);
    const radiators = sizes.filter((size) => size >= 240);
    if (!sizes.length) return true;
    if (!radiators.length) return false;
    return radiators.every((size) => size === 240 || size === 280 || size === 360);
  }
  if (/doble torre|dual tower|twin tower/.test(name)) return true;
  if (/\b(80|92)\s*mm\b/.test(name) && !/\b(120|140)\s*mm\b/.test(name)) return false;
  return true;
}

function allowsCase(product: ProductI): boolean {
  const name = normalizeText(`${product.name ?? ""}`);
  if (/fuente de poder|gabinete p\/ssd|para ssd|ssd 2\.5/.test(name)) return false;
  if (/\b(mid[\s-]?tower|midi[\s-]?tower|med[\s-]?torre|media torre|full[\s-]?tower|torre completa)\b/.test(name)) {
    return true;
  }
  if (/\b(mini[\s-]?tower|mini torre|minitorre|torre mini|mini[\s-]?itx|micro[\s-]?atx|mini[\s-]?atx|m[\s-]?atx|matx|sff|small[\s-]?form|htpc)\b|\bitx\b/.test(name)) {
    return false;
  }
  return true;
}

function ramDdr(product: ProductI): string[] {
  return extractDdrGenerations(textOf(product)).filter(
    (ddr) => ddr === "DDR4" || ddr === "DDR5",
  );
}

export function proRamPlatform(
  selected: Record<string, ProductI>,
): "DDR4" | "DDR5" | null {
  const sockets = [selected.procesador, selected.madre]
    .filter(Boolean)
    .map((product) => detectProSocket(product));
  if (sockets.includes("AM5") || sockets.includes("LGA1851")) return "DDR5";
  if (sockets.includes("AM4")) return "DDR4";
  const board = selected.madre;
  if (board) {
    const ddr = ramDdr(board);
    if (ddr.includes("DDR5") && !ddr.includes("DDR4")) return "DDR5";
    if (ddr.includes("DDR4") && !ddr.includes("DDR5")) return "DDR4";
  }
  return null;
}

function allowsRam(product: ProductI, selected: Record<string, ProductI>): boolean {
  const ddr = ramDdr(product);
  if (!ddr.length) return false;
  const required = proRamPlatform(selected);
  if (required) return ddr.includes(required) && ddr.length === 1;
  return true;
}

export function matchesProLevel(
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): boolean {
  if (stepId === "procesador") return allowsCpu(product);
  if (stepId === "madre") return allowsMotherboard(product);
  if (stepId === "ram") return allowsRam(product, selected);
  if (stepId === "gpu") return allowsGpu(product);
  if (stepId === "cooling") return allowsCooler(product);
  if (stepId === "gabinete") return allowsCase(product);
  if (stepId === "fuente") return allowsPsu(product);
  return true;
}
