import ProductI from "@/app/interfaces/products/product.interface";
import { resolveProductMaxStock } from "@/app/utils/cartLineHelpers";
import { BUILDER_STEPS } from "./builderSteps";
import {
  detectEntrySocket,
  entryChipsetSocket,
  entryRamPlatform,
  matchesEntryLevel,
} from "./entryLevelRules";
import {
  detectMidSocket,
  matchesMidLevel,
  midChipsetSocket,
  midRamPlatform,
} from "./midLevelRules";
import {
  detectProSocket,
  matchesProLevel,
  proChipsetSocket,
  proRamPlatform,
} from "./proLevelRules";
import {
  extractDdrGenerations,
  normalizeCaracteristicasRows,
} from "@/app/utils/memoryTypeFilters";
import { isProcessorBrandProp } from "@/app/utils/motherboardFilters";
import { hardenText, textHasLooseBrand } from "@/app/utils/looseMatch";
import { declaredRadiators, isLiquidCooler } from "./radiatorFit";

export { declaredRadiators, isLiquidCooler } from "./radiatorFit";

function normalize(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function textOf(product: ProductI): string {
  const specs = normalizeCaracteristicasRows(product.caracteristicas).map(
    (row) => row.value,
  );
  return [product.name, product.description, ...specs]
    .map(normalize)
    .filter(Boolean)
    .join(" ");
}

/** Largo de la tarjeta, en mm, solo si el texto lo dice. */
export function declaredGpuLength(product: ProductI): number | null {
  const blob = textOf(product);
  const patterns = [
    /(?:largo|longitud|length)\s*(?:de\s*)?(\d{2,4})\s*mm/,
    /(\d{2,4})\s*mm\s*(?:de\s*)?(?:largo|longitud|length)/,
  ];
  for (const pattern of patterns) {
    const value = Number(blob.match(pattern)?.[1]);
    if (value >= 150 && value <= 500) return value;
  }
  return null;
}

/** Espacio máximo para la tarjeta, en mm, solo si el gabinete lo dice. */
export function declaredGpuClearance(product: ProductI): number | null {
  const blob = textOf(product);
  const patterns = [
    /(?:gpu|vga|video|grafica)[^.]{0,60}?(\d{2,4})\s*mm/,
    /(\d{2,4})\s*mm[^.]{0,60}?(?:gpu|vga|video|grafica)/,
  ];
  for (const pattern of patterns) {
    const value = Number(blob.match(pattern)?.[1]);
    if (value >= 150 && value <= 500) return value;
  }
  return null;
}
function entryMessage(stepId: string): string {
  if (stepId === "procesador") return "Ese procesador no está en la lista de PC de entrada.";
  if (stepId === "madre") return "Esa tarjeta madre no está en la lista de PC de entrada.";
  if (stepId === "ram") return "Esa memoria no corresponde a la plataforma de esta PC.";
  if (stepId === "gpu") return "Esa tarjeta de video no está en la lista de PC de entrada.";
  if (stepId === "cooling") {
    return "En PC de entrada el enfriamiento líquido solo puede ser de 120 o 240 mm.";
  }
  if (stepId === "fuente") {
    return "La fuente debe ser de 500 a 750 W, con 80 Plus blanco, bronce u oro.";
  }
  return "Esa pieza no cumple las reglas de PC de entrada.";
}

function sellableIssue(product: ProductI): string | null {
  if (product.active != null && Number(product.active) !== 1) {
    return "Esta pieza ya no está disponible.";
  }
  const stock = resolveProductMaxStock(product);
  const quantity = Math.max(1, Number(product.quantity) || 1);
  if (stock <= 0) return "Esta pieza no tiene stock.";
  if (quantity > stock) return "La bodega no alcanza para esa cantidad.";
  return null;
}

/** Ajusta una pieza ya elegida cuando el stock o el estado cambian en vivo. */
export function livePieceVerdict(product: ProductI): {
  product: ProductI | null;
  note: string | null;
  level: "info" | "warning" | "error";
} {
  if (product.active != null && Number(product.active) !== 1) {
    return {
      product: null,
      note: "ya no está disponible y se quitó de la build.",
      level: "error",
    };
  }

  const maxStock = resolveProductMaxStock(product);
  const quantity = Math.max(1, Number(product.quantity) || 1);
  if (maxStock <= 0) {
    return {
      product: null,
      note: "se quedó sin stock en la bodega elegida y se quitó de la build.",
      level: "warning",
    };
  }

  if (quantity > maxStock) {
    return {
      product: { ...product, quantity: maxStock },
      note: `la bodega ahora tiene ${maxStock}. La cantidad quedó en ${maxStock}.`,
      level: "warning",
    };
  }

  return { product, note: null, level: "info" };
}

function proMessage(stepId: string): string {
  if (stepId === "procesador") return "Ese procesador no está en la lista de PC profesional.";
  if (stepId === "madre") return "Esa tarjeta madre no está en la lista de PC profesional.";
  if (stepId === "ram") return "Esa memoria no corresponde a la plataforma de esta PC.";
  if (stepId === "gpu") return "Esa tarjeta de video no está en la lista de PC profesional.";
  if (stepId === "cooling") {
    return "En PC profesional el líquido va de 240 a 360 mm y la torre desde 120 mm.";
  }
  if (stepId === "fuente") return "La fuente debe ser de 850 a 1600 W.";
  if (stepId === "gabinete") return "El gabinete debe ser de mid tower a full tower.";
  return "Esa pieza no cumple las reglas de PC profesional.";
}

function midMessage(stepId: string): string {
  if (stepId === "procesador") return "Ese procesador no está en la lista de PC intermedia.";
  if (stepId === "madre") return "Esa tarjeta madre no está en la lista de PC intermedia.";
  if (stepId === "ram") return "Esa memoria no corresponde a la plataforma de esta PC.";
  if (stepId === "gpu") return "Esa tarjeta de video no está en la lista de PC intermedia.";
  if (stepId === "cooling") {
    return "En PC intermedia el líquido va de 240 a 360 mm y la torre desde 120 mm.";
  }
  if (stepId === "fuente") return "La fuente debe ser de 750 a 1000 W.";
  if (stepId === "gabinete") return "El gabinete debe ser de mid tower a full tower.";
  return "Esa pieza no cumple las reglas de PC intermedia.";
}

export type PlatformBrand = "INTEL" | "AMD";

export function pieceSocket(nivel: string, product: ProductI) {
  if (nivel === "profesional") return detectProSocket(product) ?? proChipsetSocket(product);
  if (nivel === "intermedia") return detectMidSocket(product) ?? midChipsetSocket(product);
  return detectEntrySocket(product) ?? entryChipsetSocket(product);
}

function namedPlatformBrand(product: ProductI): PlatformBrand | null {
  const specs = normalizeCaracteristicasRows(product.caracteristicas);
  const brandName = (product as ProductI & { nameMarca?: string | null }).nameMarca;
  const blob = [product.name, brandName, ...specs.filter((row) => isProcessorBrandProp(row.prop)).map((row) => row.value)]
    .map(normalize)
    .filter(Boolean)
    .join(" ");
  const folded = hardenText(blob);
  const intel =
    textHasLooseBrand("intel", blob) || /pentium|celeron|core ultra|corei[3579]/.test(folded);
  const amd =
    textHasLooseBrand("amd", blob) || /ryzen|threadripper|epyc|athlon/.test(folded);
  if (intel === amd) return null;
  return intel ? "INTEL" : "AMD";
}

function socketPlatformBrand(nivel: string, product: ProductI): PlatformBrand | null {
  const socket = pieceSocket(nivel, product);
  if (!socket) return null;
  return socket.startsWith("LGA") ? "INTEL" : "AMD";
}

export function piecePlatformBrand(nivel: string, product: ProductI): PlatformBrand | null {
  return namedPlatformBrand(product) ?? socketPlatformBrand(nivel, product);
}

function brandLabel(brand: PlatformBrand): string {
  return brand === "INTEL" ? "Intel" : "AMD";
}

function brandIssue(
  nivel: string,
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  if (stepId !== "procesador" && stepId !== "madre") return null;
  const other = stepId === "procesador" ? selected.madre : selected.procesador;
  if (!other) return null;
  const next = piecePlatformBrand(nivel, product);
  const current = piecePlatformBrand(nivel, other);
  if (!next || !current || next === current) return null;
  const board = stepId === "madre" ? next : current;
  const cpu = stepId === "procesador" ? next : current;
  return `La tarjeta madre es para ${brandLabel(board)} y el procesador es ${brandLabel(cpu)}. No se pueden combinar.`;
}

function socketIssue(
  nivel: string,
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  if (stepId !== "procesador" && stepId !== "madre") return null;
  const other = stepId === "procesador" ? selected.madre : selected.procesador;
  if (!other) return null;
  const next = pieceSocket(nivel, product);
  const current = pieceSocket(nivel, other);
  if (!next || !current) {
    return "No se pudo confirmar el socket. Tiene que coincidir con el de la otra pieza.";
  }
  if (next !== current) {
    return `Ese componente es ${next} y el otro es ${current}. Deben ser el mismo socket.`;
  }
  return null;
}

function ramIssue(
  nivel: string,
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  if (stepId !== "ram") return null;
  const platform =
    nivel === "profesional"
      ? proRamPlatform({ ...selected, ram: product })
      : nivel === "intermedia"
        ? midRamPlatform({ ...selected, ram: product })
        : entryRamPlatform({ ...selected, ram: product });
  if (!platform) return null;
  const ddr = extractDdrGenerations(textOf(product)).filter(
    (item) => item === "DDR4" || item === "DDR5",
  );
  if (ddr.length && !ddr.includes(platform)) {
    return `Para esta plataforma la memoria tiene que ser ${platform}.`;
  }
  return null;
}

function radiatorIssue(
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  const cooler = stepId === "cooling" ? product : selected.cooling;
  const cabinet = stepId === "gabinete" ? product : selected.gabinete;
  if (!cooler || !cabinet) return null;
  if (stepId !== "cooling" && stepId !== "gabinete") return null;
  if (!isLiquidCooler(cooler)) return null;
  const coolerSizes = declaredRadiators(cooler);
  const caseSizes = declaredRadiators(cabinet);
  if (!coolerSizes.length && !caseSizes.length) return null;
  if (!coolerSizes.length) {
    return "El enfriamiento líquido no declara el tamaño del radiador.";
  }
  if (!caseSizes.length) {
    return "El gabinete no declara qué radiador admite.";
  }
  if (coolerSizes.some((size) => caseSizes.includes(size))) return null;
  return `El gabinete declara radiador de ${caseSizes.join(" o ")} mm y el enfriamiento es de ${coolerSizes.join(" o ")} mm.`;
}

function gpuIssue(
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  if (stepId !== "gpu" && stepId !== "gabinete") return null;
  const gpu = stepId === "gpu" ? product : selected.gpu;
  const cabinet = stepId === "gabinete" ? product : selected.gabinete;
  if (!gpu || !cabinet) return null;
  const length = declaredGpuLength(gpu);
  const clearance = declaredGpuClearance(cabinet);
  if (length == null && clearance == null) return null;
  if (length == null) return "La tarjeta de video no declara su largo.";
  if (clearance == null) return "El gabinete no declara el espacio para la tarjeta de video.";
  if (length <= clearance) return null;
  return `La tarjeta mide ${length} mm y el gabinete admite hasta ${clearance} mm.`;
}

function wattNumbers(blob: string): number[] {
  return [...blob.matchAll(/\b(\d{2,4})\s*w(?:atts?)?\b/g)].map((match) => Number(match[1]));
}

function measureText(product: ProductI): string {
  return textOf(product).replace(/(\d)[.,](\d{3})\b/g, "$1$2");
}

/** Watts de la fuente, solo si el texto los dice. */
export function declaredSupplyWatts(product: ProductI): number | null {
  const watts = wattNumbers(measureText(product)).filter((watt) => watt >= 300 && watt <= 2000);
  if (!watts.length) return null;
  return Math.max(...watts);
}

/** Consumo declarado del procesador o de la tarjeta, sin la fuente recomendada. */
export function declaredDrawWatts(product: ProductI, kind: "cpu" | "gpu"): number | null {
  const blob = measureText(product).replace(
    /\b(?:fuente|psu|recomend\w*|sugerid\w*|required|recommended)\b[^.]{0,30}?\b\d{2,4}\s*w(?:atts?)?\b/g,
    " ",
  );
  const [min, max] = kind === "cpu" ? [35, 300] : [70, 600];
  const watts = wattNumbers(blob).filter((watt) => watt >= min && watt <= max);
  if (!watts.length) return null;
  return Math.max(...watts);
}

function powerIssue(
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  if (stepId !== "procesador" && stepId !== "gpu" && stepId !== "fuente") return null;
  const cpu = stepId === "procesador" ? product : selected.procesador;
  const gpu = stepId === "gpu" ? product : selected.gpu;
  const psu = stepId === "fuente" ? product : selected.fuente;
  if (!cpu || !gpu || !psu) return null;
  const cpuWatts = declaredDrawWatts(cpu, "cpu");
  const gpuWatts = declaredDrawWatts(gpu, "gpu");
  const supply = declaredSupplyWatts(psu);
  if (cpuWatts == null || gpuWatts == null || supply == null) return null;
  const needed = cpuWatts + gpuWatts;
  if (supply >= needed) return null;
  return `La fuente es de ${supply} W y el procesador más la tarjeta de video declaran ${needed} W.`;
}

/** Primera razón por la que esta pieza no puede quedarse en la build. */
export function selectionIssue(
  nivel: string,
  stepId: string,
  product: ProductI,
  selected: Record<string, ProductI>,
): string | null {
  const stock = sellableIssue(product);
  if (stock) return stock;
  if (nivel === "entrada" && !matchesEntryLevel(stepId, product, selected)) {
    return entryMessage(stepId);
  }
  if (nivel === "intermedia" && !matchesMidLevel(stepId, product, selected)) {
    return midMessage(stepId);
  }
  if (nivel === "profesional" && !matchesProLevel(stepId, product, selected)) {
    return proMessage(stepId);
  }
  return (
    brandIssue(nivel, stepId, product, selected) ??
    socketIssue(nivel, stepId, product, selected) ??
    ramIssue(nivel, stepId, product, selected) ??
    radiatorIssue(stepId, product, selected) ??
    gpuIssue(stepId, product, selected) ??
    powerIssue(stepId, product, selected)
  );
}

export function firstBuildIssue(
  nivel: string,
  selected: Record<string, ProductI>,
): { stepId: string; message: string } | null {
  for (const step of BUILDER_STEPS) {
    const product = selected[step.id];
    if (!product) continue;
    const message = selectionIssue(nivel, step.id, product, selected);
    if (message) return { stepId: step.id, message: `${step.label}: ${message}` };
  }
  return null;
}
