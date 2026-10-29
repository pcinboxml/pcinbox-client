import ProductI from "@/app/interfaces/products/product.interface";
import {
  BRANCH_STOCK_FILTER_OPTIONS,
  BranchStockFilterId,
  productMatchesSelectedBranches,
} from "@/app/utils/branchStockFilters";
import {
  collectMemoryTypesFromProducts,
  extractDdrGenerations,
  normalizeCaracteristicasRows,
  productMatchesMemoryType,
} from "@/app/utils/memoryTypeFilters";
import {
  collectProcessorBrandsFromProducts,
  collectProcessorSocketsFromProducts,
  productMatchesProcessorBrand,
  productMatchesProcessorSocket,
  type ProcessorBrand,
} from "@/app/utils/motherboardFilters";
import type { CatalogSnapshot } from "./builderCatalogCache";
import {
  BUILDER_STEPS,
  BuilderStep,
  productMatchesStep,
} from "./builderSteps";
import {
  matchesEntryLevel,
} from "./entryLevelRules";
import {
  matchesMidLevel,
  type MidSocket,
} from "./midLevelRules";
import {
  matchesProLevel,
} from "./proLevelRules";
import { productCatalogText } from "@/app/utils/catalogText";
import { looseIncludes } from "@/app/utils/looseMatch";
import { brandsInProducts, productMatchesBrand } from "./brandMatch";
import {
  declaredDrawWatts,
  declaredGpuClearance,
  declaredGpuLength,
  declaredRadiators,
  declaredSupplyWatts,
  piecePlatformBrand,
  pieceSocket,
} from "./builderFit";
import { isLiquidCooler } from "./radiatorFit";

export const BUILDER_PAGE_SIZE = 12;

const BRANCH_IDS = new Set<string>(
  BRANCH_STOCK_FILTER_OPTIONS.map((option) => option.id),
);

export type BuilderCatalogRequest = {
  stepId: string;
  nivel: string;
  page: number;
  limit: number;
  q: string;
  marcaIds: number[];
  sort: "" | "1" | "2";
  branches: BranchStockFilterId[];
  memoryType: string | null;
  cpuBrand: ProcessorBrand | null;
  socket: string | null;
  socketLock: MidSocket | null;
  platformLock: "INTEL" | "AMD" | null;
  memoryLock: "DDR4" | "DDR5" | null;
  radiators: number[];
  gpuLength: number | null;
  gpuClearance: number | null;
  minSupply: number | null;
  maxDraw: number | null;
  excludeId: string | null;
};

export type BuilderCatalogPage = {
  products: ProductI[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  marcas: { id: number; name: string }[];
  sockets: string[];
  memoryTypes: string[];
  cpuBrands: ProcessorBrand[];
};

function selectedForMemory(lock: "DDR4" | "DDR5" | null): Record<string, ProductI> {
  if (!lock) return {};
  return { madre: { name: lock } as ProductI };
}

function matchesSearch(product: ProductI, needle: string): boolean {
  if (!needle) return true;
  return looseIncludes(productCatalogText(product), needle);
}

/** El SKU puede ser un código inventado. La búsqueda sí lo usa; estos filtros no. */
function withoutSku(product: ProductI): ProductI {
  return { ...product, sku: "" };
}

export function parseBuilderRequest(params: URLSearchParams): BuilderCatalogRequest | null {
  const stepId = params.get("step")?.trim() ?? "";
  if (!BUILDER_STEPS.some((step) => step.id === stepId)) return null;

  const page = Math.max(1, Number(params.get("page")) || 1);
  const limit = Math.min(24, Math.max(1, Number(params.get("limit")) || BUILDER_PAGE_SIZE));
  const marcaIds = (params.get("marcas") ?? "")
    .split(",")
    .map((item) => Number(item))
    .filter((id) => Number.isFinite(id) && id > 0);
  const sortParam = params.get("sort");
  const sort = sortParam === "1" || sortParam === "2" ? sortParam : "";
  const cpuParam = params.get("cpuBrand");
  const cpuBrand = cpuParam === "INTEL" || cpuParam === "AMD" ? cpuParam : null;
  const socketLockParam = params.get("socketLock");
  const socketLock =
    socketLockParam === "AM4" ||
    socketLockParam === "AM5" ||
    socketLockParam === "LGA1700" ||
    socketLockParam === "LGA1851"
      ? socketLockParam
      : null;
  const platformParam = params.get("platformLock");
  const platformLock = platformParam === "INTEL" || platformParam === "AMD" ? platformParam : null;
  const memoryLockParam = params.get("memoryLock");
  const memoryLock =
    memoryLockParam === "DDR4" || memoryLockParam === "DDR5" ? memoryLockParam : null;
  const radiators = (params.get("radiators") ?? "")
    .split(",")
    .map((item) => Number(item))
    .filter((size) => Number.isFinite(size) && size > 0);
  const gpuLength = Number(params.get("gpuLength"));
  const gpuClearance = Number(params.get("gpuClearance"));
  const minSupply = Number(params.get("minSupply"));
  const maxDraw = Number(params.get("maxDraw"));
  const branches = (params.get("branches") ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is BranchStockFilterId => BRANCH_IDS.has(item));

  return {
    stepId,
    nivel: params.get("nivel")?.trim() || "",
    page,
    limit,
    q: (params.get("q") ?? "").trim().slice(0, 80).toLowerCase(),
    marcaIds,
    sort,
    branches,
    memoryType: params.get("memoryType")?.trim() || null,
    cpuBrand,
    socket: params.get("socket")?.trim() || null,
    socketLock,
    platformLock,
    memoryLock,
    radiators,
    gpuLength: Number.isFinite(gpuLength) && gpuLength > 0 ? gpuLength : null,
    gpuClearance: Number.isFinite(gpuClearance) && gpuClearance > 0 ? gpuClearance : null,
    minSupply: Number.isFinite(minSupply) && minSupply > 0 ? minSupply : null,
    maxDraw: Number.isFinite(maxDraw) && maxDraw > 0 ? maxDraw : null,
    excludeId: params.get("excludeId")?.trim() || null,
  };
}

export function queryBuilderCatalog(
  snapshot: CatalogSnapshot,
  request: BuilderCatalogRequest,
): BuilderCatalogPage {
  const step = BUILDER_STEPS.find((item) => item.id === request.stepId) as BuilderStep;
  const isEntry = request.nivel === "entrada";
  const isMid = request.nivel === "intermedia";
  const isPro = request.nivel === "profesional";
  const seen = new Set<string>();
  const memoryContext = selectedForMemory(request.memoryLock);

  const eligible = snapshot.products.filter((product) => {
    const id = String(product.idProduct);
    if (seen.has(id)) return false;
    if (Number(product.stock) <= 0) return false;
    if (product.active != null && Number(product.active) !== 1) return false;
    if (!productMatchesStep(product, step, snapshot.categories)) return false;
    if (isEntry && !matchesEntryLevel(step.id, product, memoryContext)) return false;
    if (isMid && !matchesMidLevel(step.id, product, memoryContext)) return false;
    if (isPro && !matchesProLevel(step.id, product, memoryContext)) return false;
    if (request.memoryLock && step.id === "ram") {
      const specs = normalizeCaracteristicasRows(product.caracteristicas).map(
        (row) => row.value,
      );
      const ddr = extractDdrGenerations(
        [product.name, product.description, ...specs]
          .filter(Boolean)
          .join(" "),
      ).filter((item) => item === "DDR4" || item === "DDR5");
      if (ddr.length && !ddr.includes(request.memoryLock)) return false;
    }
    if (request.socketLock && (step.id === "procesador" || step.id === "madre")) {
      if (pieceSocket(request.nivel, product) !== request.socketLock) return false;
    }
    if (request.platformLock && (step.id === "procesador" || step.id === "madre")) {
      const brand = piecePlatformBrand(request.nivel, product);
      if (brand && brand !== request.platformLock) return false;
    }
    if (
      request.radiators.length &&
      (step.id === "cooling" || step.id === "gabinete") &&
      (step.id === "gabinete" || isLiquidCooler(product))
    ) {
      const declared = declaredRadiators(product);
      if (!declared.length || !declared.some((size) => request.radiators.includes(size))) {
        return false;
      }
    }
    if (request.gpuClearance && step.id === "gpu") {
      const length = declaredGpuLength(product);
      if (length == null || length > request.gpuClearance) return false;
    }
    if (request.gpuLength && step.id === "gabinete") {
      const clearance = declaredGpuClearance(product);
      if (clearance == null || request.gpuLength > clearance) return false;
    }
    if (request.minSupply && step.id === "fuente") {
      const supply = declaredSupplyWatts(product);
      if (supply != null && supply < request.minSupply) return false;
    }
    if (request.maxDraw && (step.id === "procesador" || step.id === "gpu")) {
      const draw = declaredDrawWatts(product, step.id === "procesador" ? "cpu" : "gpu");
      if (draw != null && draw > request.maxDraw) return false;
    }
    if (request.excludeId && id === request.excludeId) return false;
    seen.add(id);
    return true;
  });

  const marcas = brandsInProducts(eligible, snapshot.marcas);
  const selectedBrands = snapshot.marcas.filter((brand) => request.marcaIds.includes(brand.id));

  const filtered = eligible.filter((product) => {
    if (
      selectedBrands.length > 0 &&
      !selectedBrands.some((brand) =>
        productMatchesBrand(withoutSku(product), brand, snapshot.marcas),
      )
    ) {
      return false;
    }
    if (!productMatchesSelectedBranches(product, request.branches)) return false;
    if (request.memoryType && !productMatchesMemoryType(withoutSku(product), request.memoryType)) {
      return false;
    }
    if (request.cpuBrand && !productMatchesProcessorBrand(withoutSku(product), request.cpuBrand)) {
      return false;
    }
    if (request.socket && !productMatchesProcessorSocket(withoutSku(product), request.socket)) {
      return false;
    }
    return matchesSearch(product, request.q);
  });

  if (request.sort === "1") {
    filtered.sort((a, b) => Number(b.price) - Number(a.price));
  } else {
    filtered.sort((a, b) => Number(a.price) - Number(b.price));
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / request.limit));
  const page = Math.min(request.page, totalPages);
  const start = (page - 1) * request.limit;

  return {
    products: filtered.slice(start, start + request.limit),
    total,
    page,
    limit: request.limit,
    totalPages,
    marcas,
    sockets: step.id === "procesador" || step.id === "madre"
      ? collectProcessorSocketsFromProducts(eligible.map(withoutSku))
      : [],
    memoryTypes: step.id === "ram" ? collectMemoryTypesFromProducts(eligible.map(withoutSku)) : [],
    cpuBrands: step.id === "madre" ? collectProcessorBrandsFromProducts(eligible.map(withoutSku)) : [],
  };
}
