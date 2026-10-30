import { BRANCH_STOCK_FILTER_OPTIONS, BranchStockFilterId } from "@/app/utils/branchStockFilters";
import type { ProcessorBrand } from "@/app/utils/motherboardFilters";
import { BUILDER_STEPS } from "./builderSteps";

export type BuilderStepView = {
  query: string;
  appliedQuery: string;
  page: number;
  marcaIds: number[];
  sort: "" | "1" | "2";
  branches: BranchStockFilterId[];
  memoryType: string | null;
  cpuBrand: ProcessorBrand | null;
  socket: string | null;
};

const PREFIX = "pcinbox:builder-view:";

export function defaultBuilderStepView(): BuilderStepView {
  return {
    query: "",
    appliedQuery: "",
    page: 1,
    marcaIds: [],
    sort: "2",
    branches: [],
    memoryType: null,
    cpuBrand: null,
    socket: null,
  };
}

function viewKey(nivel: string) {
  return `${PREFIX}${nivel}`;
}

function isStepId(value: string) {
  return BUILDER_STEPS.some((step) => step.id === value);
}

function readView(value: Partial<BuilderStepView> | null | undefined): BuilderStepView {
  const fallback = defaultBuilderStepView();
  if (!value || typeof value !== "object") return fallback;
  const branchIds = new Set(BRANCH_STOCK_FILTER_OPTIONS.map((item) => item.id));
  const sort = value.sort === "1" || value.sort === "2" ? value.sort : fallback.sort;
  const cpuBrand = value.cpuBrand === "INTEL" || value.cpuBrand === "AMD" ? value.cpuBrand : null;
  const page = Math.floor(Number(value.page));
  return {
    query: typeof value.query === "string" ? value.query.slice(0, 80) : "",
    appliedQuery: typeof value.appliedQuery === "string" ? value.appliedQuery.slice(0, 80) : "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    marcaIds: Array.isArray(value.marcaIds)
      ? value.marcaIds.map(Number).filter((id) => Number.isFinite(id) && id > 0)
      : [],
    sort,
    branches: Array.isArray(value.branches)
      ? value.branches.filter((id): id is BranchStockFilterId => branchIds.has(id as BranchStockFilterId))
      : [],
    memoryType: typeof value.memoryType === "string" && value.memoryType ? value.memoryType : null,
    cpuBrand,
    socket: typeof value.socket === "string" && value.socket ? value.socket : null,
  };
}

export function readBuilderStepView(nivel: string, stepId: string): BuilderStepView {
  if (typeof window === "undefined") return defaultBuilderStepView();
  try {
    const raw = sessionStorage.getItem(viewKey(nivel));
    if (!raw) return defaultBuilderStepView();
    const parsed = JSON.parse(raw) as Record<string, Partial<BuilderStepView>>;
    if (!isStepId(stepId) || !parsed?.[stepId]) return defaultBuilderStepView();
    return readView(parsed[stepId]);
  } catch {
    return defaultBuilderStepView();
  }
}

export function writeBuilderStepView(nivel: string, stepId: string, view: BuilderStepView) {
  if (typeof window === "undefined" || !isStepId(stepId)) return;
  try {
    const raw = sessionStorage.getItem(viewKey(nivel));
    const parsed = raw ? (JSON.parse(raw) as Record<string, BuilderStepView>) : {};
    parsed[stepId] = view;
    sessionStorage.setItem(viewKey(nivel), JSON.stringify(parsed));
  } catch {
    // La pestaña puede rechazar el guardado. La vista sigue en pantalla.
  }
}

export function clearBuilderStepViews(nivel: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(viewKey(nivel));
    sessionStorage.removeItem(urlKey(nivel));
  } catch {
    // ignore
  }
}

function urlKey(nivel: string) {
  return `pcinbox:builder-url:${nivel}`;
}

export function builderViewToSearch(stepId: string, view: BuilderStepView): string {
  const params = new URLSearchParams();
  params.set("paso", stepId);
  if (view.page > 1) params.set("page", String(view.page));
  if (view.appliedQuery) params.set("q", view.appliedQuery);
  if (view.sort === "1") params.set("sort", "1");
  if (view.marcaIds.length) params.set("marcas", view.marcaIds.join(","));
  if (view.branches.length) params.set("bodegas", view.branches.join(","));
  if (view.memoryType) params.set("memoria", view.memoryType);
  if (view.cpuBrand) params.set("cpu", view.cpuBrand);
  if (view.socket) params.set("socket", view.socket);
  return `?${params.toString()}`;
}

export function builderViewFromSearch(search: string): { stepId: string; view: BuilderStepView } | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const stepId = params.get("paso")?.trim() ?? "";
  if (!isStepId(stepId)) return null;
  const marcas = (params.get("marcas") ?? "")
    .split(",")
    .map((item) => Number(item))
    .filter((id) => Number.isFinite(id) && id > 0);
  const q = params.get("q") ?? "";
  return {
    stepId,
    view: readView({
      query: q,
      appliedQuery: q,
      page: Number(params.get("page") ?? 1),
      marcaIds: marcas,
      sort: params.get("sort") === "1" ? "1" : "2",
      branches: (params.get("bodegas") ?? "").split(",").filter(Boolean) as BranchStockFilterId[],
      memoryType: params.get("memoria"),
      cpuBrand: params.get("cpu") === "INTEL" || params.get("cpu") === "AMD" ? params.get("cpu") : null,
      socket: params.get("socket"),
    }),
  };
}

export function readBuilderUrl(nivel: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = sessionStorage.getItem(urlKey(nivel));
    if (!saved || !builderViewFromSearch(saved)) return null;
    return saved;
  } catch {
    return null;
  }
}

export function writeBuilderUrl(nivel: string, search: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(urlKey(nivel), search);
  } catch {
    // La pestaña puede rechazar el guardado.
  }
}

export function publishBuilderUrl(nivel: string, stepId: string, view: BuilderStepView) {
  const search = builderViewToSearch(stepId, view);
  writeBuilderUrl(nivel, search);
  if (typeof window === "undefined") return;
  const next = `${window.location.pathname}${search}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === next) return;
  window.history.replaceState(window.history.state, "", next);
}
