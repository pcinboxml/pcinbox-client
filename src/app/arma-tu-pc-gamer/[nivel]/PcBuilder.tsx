"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MdArrowDropDown, MdAutorenew, MdCheck, MdFilterList, MdInbox } from "react-icons/md";
import ProductI from "@/app/interfaces/products/product.interface";
import useAddToCart from "@/app/hooks/useAddToCart";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import BuilderFinishModal from "../BuilderFinishModal";
import BuilderNotice from "../BuilderNotice";
import BuilderWarehouseModal from "../BuilderWarehouseModal";
import useBuilderQuote from "../useBuilderQuote";
import { useBodyClass } from "@/app/hooks/useBodyClass";
import useDebounced from "@/app/hooks/useDebounced";
import { useMaxWidth } from "@/app/hooks/useMaxWidth";
import { usePcLevelImages } from "@/app/hooks/useBannerVersions";
import type { PcLevel } from "@/app/lib/bannerVersions";
import { needsBranchSelector } from "@/app/utils/branchSelectorModal";
import { resolveProductBranchLabel } from "@/app/utils/branchDisplay";
import { subscribeCatalogLiveSync } from "@/app/utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdate } from "@/app/utils/catalogLiveSync.utils";
import { findDdrIncompatibility } from "@/app/utils/componentCompatibility";
import { formatProductDisplayName } from "@/app/utils/productDisplayName";
import { getScrollContainer, scrollAppToElement } from "@/app/utils/scrollUtils";
import {
  BRANCH_STOCK_FILTER_OPTIONS,
  BranchStockFilterId,
} from "@/app/utils/branchStockFilters";
import { type ProcessorBrand } from "@/app/utils/motherboardFilters";
import { useBuilderStepCatalog } from "../builderCatalog";
import {
  builderViewFromSearch,
  clearBuilderStepViews,
  defaultBuilderStepView,
  publishBuilderUrl,
  readBuilderStepView,
  readBuilderUrl,
  writeBuilderStepView,
  type BuilderStepView,
} from "../builderViewSession";
import { declaredDrawWatts, declaredGpuClearance, declaredGpuLength, declaredRadiators, declaredSupplyWatts, firstBuildIssue, livePieceVerdict, piecePlatformBrand, pieceSocket, selectionIssue } from "../builderFit";
import { BUILDER_STEPS } from "../builderSteps";
import { entryRamPlatform } from "../entryLevelRules";
import { midRamPlatform } from "../midLevelRules";
import { proRamPlatform } from "../proLevelRules";
import styles from "./pc-build.module.css";
import { FloatSelect, MultiFilterSelect } from "../floatingSelect";

type Props = {
  nivel: string;
  title: string;
  className?: string;
};

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function BusyLabel({ label }: { label: string }) {
  return (
    <span className={styles.busy}>
      <MdAutorenew className={styles.spin} size={18} aria-hidden />
      {label}
    </span>
  );
}

type NoticeType = "success" | "error" | "warning" | "info";

type FilterDraft = {
  query: string;
  sort: "" | "1" | "2";
  marcaIds: number[];
  cpuBrand: ProcessorBrand | null;
  socket: string | null;
  memoryType: string | null;
  branches: BranchStockFilterId[];
};

function hasFiltersBesidesSearch(filters: {
  sort: "" | "1" | "2";
  marcaIds: number[];
  cpuBrand: ProcessorBrand | null;
  socket: string | null;
  memoryType: string | null;
  branches: BranchStockFilterId[];
}) {
  return (
    filters.sort !== DEFAULT_SORT ||
    filters.marcaIds.length > 0 ||
    Boolean(filters.cpuBrand) ||
    Boolean(filters.socket) ||
    Boolean(filters.memoryType) ||
    filters.branches.length > 0
  );
}

const PAGE_SIZE = 12;
const DEFAULT_SORT = "2" as const;
const UNDO_MS = 8000;

function scrollBuilderCatalog() {
  const target = document.getElementById("pc-builder-grid");
  if (!target) return;
  const header =
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--app-header-sticky-height",
      ),
    ) || 0;
  const barHeight = (id: string) => {
    const bar = document.getElementById(id);
    if (!bar || getComputedStyle(bar).display === "none") return 0;
    return bar.getBoundingClientRect().height + 8;
  };
  const offset =
    header +
    barHeight("pc-builder-edge") +
    barHeight("pc-builder-filterbar") +
    12;
  const container = getScrollContainer();
  if (!container) {
    scrollAppToElement(target, {
      behavior: "auto",
      offsetPx: offset,
      force: true,
    });
    return;
  }
  const nextTop =
    container.scrollTop +
    (target.getBoundingClientRect().top - container.getBoundingClientRect().top) -
    offset;
  container.scrollTop = Math.max(0, nextTop);
}

function joinLabels(labels: string[]) {
  if (labels.length <= 1) return labels[0] ?? "";
  return `${labels.slice(0, -1).join(", ")} y ${labels[labels.length - 1]}`;
}

function pageNumbers(current: number, total: number): number[] {
  const end = Math.min(total, Math.max(current + 2, 5));
  const start = Math.max(1, end - 4);
  const pages: number[] = [];
  for (let number = start; number <= Math.min(total, start + 4); number += 1) {
    pages.push(number);
  }
  return pages;
}

function productLabel(product: ProductI): string {
  const name = formatProductDisplayName(product.name);
  const nameKey = name.toLowerCase();
  const description = String(product.description ?? "").replace(/\s+/g, " ").trim();
  const sku = String(product.sku ?? "").trim();
  if (
    description &&
    description.length <= 90 &&
    !nameKey.includes(description.toLowerCase())
  ) {
    return `${name} · ${description}`;
  }
  if (sku && !/^\d{8,}$/.test(sku) && !nameKey.includes(sku.toLowerCase())) {
    return `${name} · ${sku}`;
  }
  return name;
}

function chosenBranch(product: ProductI): string {
  const id = Number(product.storeId);
  if (!Number.isFinite(id) || id <= 0) return "";
  return resolveProductBranchLabel(product);
}

function firstImage(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!Array.isArray(value)) return null;
  for (const item of value) {
    if (typeof item === "string" && item.trim()) return item.trim();
    if (item && typeof item === "object") {
      const row = item as { url?: unknown; imageUrl?: unknown };
      if (typeof row.url === "string" && row.url.trim()) return row.url.trim();
      if (typeof row.imageUrl === "string" && row.imageUrl.trim()) return row.imageUrl.trim();
    }
  }
  return null;
}

function productImage(product: ProductI): string {
  const extra = product as ProductI & { image_url?: unknown };
  return (
    firstImage(product.imageUrl) ||
    firstImage(extra.image_url) ||
    "/imagen-no-encontrada.png"
  );
}

type BuilderDraft = {
  stepId: string;
  selected: Record<string, ProductI>;
};

type ClearedBuild = BuilderDraft & { expiresAt: number };

function draftKey(nivel: string) {
  return `pc-builder-${nivel}`;
}

function isStepId(value: string) {
  return BUILDER_STEPS.some((step) => step.id === value);
}

function sanitizeSelected(value: unknown): Record<string, ProductI> {
  if (!value || typeof value !== "object") return {};
  const source = value as Record<string, unknown>;
  const selected: Record<string, ProductI> = {};
  const usedIds = new Set<string>();
  BUILDER_STEPS.forEach((step) => {
    const product = source[step.id];
    if (!product || typeof product !== "object" || !("idProduct" in product)) return;
    const piece = product as ProductI;
    const productId = Number(piece.idProduct);
    if (!Number.isFinite(productId) || productId <= 0) return;
    const key = String(productId);
    if (usedIds.has(key)) return;
    usedIds.add(key);
    const quantity = Math.max(1, Math.floor(Number(piece.quantity) || 1));
    selected[step.id] = { ...piece, idProduct: key, quantity };
  });
  return selected;
}

function resumeStep(selected: Record<string, ProductI>) {
  return (
    BUILDER_STEPS.find((step) => !selected[step.id])?.id ?? BUILDER_STEPS[0].id
  );
}

type OfficialConfirm =
  | { ok: true; pieces: { stepId: string; product: ProductI }[] }
  | { ok: false; stepId?: string; message: string }
  | null;

function piecePayload(selected: Record<string, ProductI>) {
  return BUILDER_STEPS.flatMap((step) => {
    const product = selected[step.id];
    if (!product) return [];
    return [
      {
        stepId: step.id,
        idProduct: Number(product.idProduct),
        quantity: Math.max(1, Math.floor(Number(product.quantity) || 1)),
        storeId: product.storeId ?? null,
      },
    ];
  });
}

function selectedFromConfirmed(pieces: { stepId: string; product: ProductI }[]) {
  const selected: Record<string, ProductI> = {};
  for (const piece of pieces) selected[piece.stepId] = piece.product;
  return selected;
}

async function confirmOfficialBuild(
  nivel: string,
  selected: Record<string, ProductI>,
): Promise<OfficialConfirm> {
  try {
    const response = await fetch("/api/arma-tu-pc-gamer/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nivel, pieces: piecePayload(selected) }),
    });
    const body = (await response.json()) as OfficialConfirm;
    if (!body || typeof body !== "object" || !("ok" in body)) return null;
    return body;
  } catch {
    return null;
  }
}

function readDraft(nivel: string): BuilderDraft {
  const key = draftKey(nivel);
  const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key);
  if (!raw) return { stepId: BUILDER_STEPS[0].id, selected: {} };
  const parsed = JSON.parse(raw) as {
    stepId?: unknown;
    selected?: unknown;
  };
  const selected = sanitizeSelected(
    parsed && typeof parsed.selected === "object" ? parsed.selected : parsed,
  );
  const stepId =
    typeof parsed?.stepId === "string" && isStepId(parsed.stepId)
      ? parsed.stepId
      : resumeStep(selected);
  return { stepId, selected };
}

export default function PcBuilder({ nivel, title, className }: Props) {
  const { dataCategories, setDataModal } = useTheContext();
  const levelImages = usePcLevelImages();
  const levelImage = levelImages?.[nivel as PcLevel] ?? null;
  const { formatCurrency } = useService();
  const { addToCart } = useAddToCart();
  const { startQuote, quoting } = useBuilderQuote();
  const [stepId, setStepId] = useState(BUILDER_STEPS[0].id);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const debouncedQuery = useDebounced(query, 200);
  const [page, setPage] = useState(1);
  const [marcaIds, setMarcaIds] = useState<number[]>([]);
  const [sort, setSort] = useState<"" | "1" | "2">(DEFAULT_SORT);
  const [branches, setBranches] = useState<BranchStockFilterId[]>([]);
  const [memoryType, setMemoryType] = useState<string | null>(null);
  const [cpuBrand, setCpuBrand] = useState<ProcessorBrand | null>(null);
  const [socket, setSocket] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, ProductI>>({});
  const [finishing, setFinishing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [undo, setUndo] = useState<ClearedBuild | null>(null);
  const [undoLeft, setUndoLeft] = useState(0);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [drawerLayout, setDrawerLayout] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [filterDraft, setFilterDraft] = useState<FilterDraft | null>(null);
  const narrowFilters = useMaxWidth(1199);
  useBodyClass("filter-drawer-open", filtersOpen);
  useBodyClass("sort-sheet-open", sortOpen);
  const selectedRef = useRef(selected);
  const stepIdRef = useRef(stepId);
  const finishingRef = useRef(false);
  const shownStepRef = useRef<string | null>(null);
  const restoredPageRef = useRef<number | null>(null);
  const suppressViewWriteRef = useRef(false);
  const forgetViewsRef = useRef(false);
  const viewRef = useRef<BuilderStepView>(defaultBuilderStepView());
  const urlViewRef = useRef<{ stepId: string; view: BuilderStepView } | null>(null);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    stepIdRef.current = stepId;
  }, [stepId]);

  useEffect(() => {
    const key = draftKey(nivel);
    try {
      const draft = readDraft(nivel);
      setSelected(draft.selected);
      const fromUrl =
        builderViewFromSearch(window.location.search) ??
        builderViewFromSearch(readBuilderUrl(nivel) ?? "");
      if (fromUrl) {
        urlViewRef.current = fromUrl;
        setStepId(fromUrl.stepId);
      } else {
        setStepId(draft.stepId);
      }
      localStorage.setItem(key, JSON.stringify(draft));
      sessionStorage.removeItem(key);
    } catch {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
    setHydrated(true);
  }, [nivel]);

  useEffect(() => {
    if (!hydrated) return;
    const current = selectedRef.current;
    const stamp = JSON.stringify(piecePayload(current));
    if (stamp === "[]") return;
    let cancel = false;
    void confirmOfficialBuild(nivel, current).then((confirmed) => {
      if (cancel || !confirmed) return;
      if (JSON.stringify(piecePayload(selectedRef.current)) !== stamp) return;
      if (!confirmed.ok) {
        if (confirmed.stepId) {
          setSelected((prev) => {
            if (!prev[confirmed.stepId!]) return prev;
            const next = { ...prev };
            delete next[confirmed.stepId!];
            return next;
          });
        }
        notify(confirmed.message, "warning");
        return;
      }
      setSelected(selectedFromConfirmed(confirmed.pieces));
    });
    return () => {
      cancel = true;
    };
  }, [hydrated, nivel]);

  useEffect(() => {
    if (!hydrated) return;
    const draft: BuilderDraft = { stepId, selected };
    try {
      localStorage.setItem(draftKey(nivel), JSON.stringify(draft));
    } catch {
      // El navegador puede rechazar el guardado. La build sigue en esta pestaña.
    }
  }, [hydrated, nivel, stepId, selected]);

  const notify = (message: string | string[], type: NoticeType = "info") => {
    const notes = (Array.isArray(message) ? message : [message]).map((item) => item.trim()).filter(Boolean);
    const close = () => {
      setDataModal((prev) =>
        prev.source === "pc-builder-notice"
          ? { ...prev, isOpen: false, children: undefined, source: undefined }
          : prev,
      );
    };
    setDataModal({
      isOpen: true,
      type: type === "error" ? "error" : type === "info" ? "info" : "warning",
      title:
        type === "error"
          ? "No se pudo continuar"
          : type === "info"
            ? "Cambio en tu armado"
            : "Revisa el armado",
      message: <BuilderNotice notes={notes} />,
      showActions: true,
      confirmLabel: "Entendido",
      cancelLabel: "",
      replaceCurrent: true,
      source: "pc-builder-notice",
      onClose: close,
      onConfirm: close,
    });
  };

  const reconcileBuild = (source: Record<string, ProductI>) => {
    const next = { ...source };
    const notes: string[] = [];
    let type: NoticeType = "info";
    let changed = false;
    let droppedStep: string | null = null;

    const drop = (id: string, note: string, level: NoticeType) => {
      delete next[id];
      changed = true;
      if (level === "error" || type === "info") type = level;
      droppedStep = droppedStep ?? id;
      notes.push(note);
    };

    for (const [id, product] of Object.entries(source)) {
      if (!next[id]) continue;
      const beforeQty = Math.max(1, Number(product.quantity) || 1);
      const verdict = livePieceVerdict(next[id]);
      const name = formatProductDisplayName(product.name);
      const label = BUILDER_STEPS.find((item) => item.id === id)?.label ?? name;
      if (!verdict.product) {
        drop(id, `${label}: ${name} ${verdict.note}`, verdict.level);
        continue;
      }
      next[id] = verdict.product;
      const afterQty = Math.max(1, Number(verdict.product.quantity) || 1);
      if (verdict.note || afterQty < beforeQty) {
        changed = true;
        if (type === "info") type = "warning";
        notes.push(
          `${label}: ${name}, ${verdict.note ?? `la bodega ahora tiene ${afterQty}. La cantidad quedó en ${afterQty}.`}`,
        );
      }
    }

    let issue = firstBuildIssue(nivel, next);
    while (issue && next[issue.stepId]) {
      drop(issue.stepId, `${issue.message} Se quitó de la build.`, "warning");
      issue = firstBuildIssue(nivel, next);
    }

    return { next, notes, type, changed, droppedStep };
  };

  useEffect(() => {
    if (!hydrated) return;
    const result = reconcileBuild(selectedRef.current);
    if (!result.changed) return;
    setSelected(result.next);
    if (result.droppedStep) setStepId(result.droppedStep);
    if (result.notes.length) notify(result.notes, result.type);
  }, [hydrated, nivel]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== draftKey(nivel) || event.newValue == null) return;
      try {
        const draft = readDraft(nivel);
        const result = reconcileBuild(draft.selected);
        const nextStep = result.droppedStep ?? draft.stepId;
        const sameBuild =
          JSON.stringify(result.next) === JSON.stringify(selectedRef.current);
        if (sameBuild && nextStep === stepIdRef.current) return;
        setSelected(result.next);
        setStepId(nextStep);
        setUndo(null);
        if (result.droppedStep) {
          setDataModal((prev) =>
            prev.source === "pc-builder-finish"
              ? { ...prev, isOpen: false, children: undefined, source: undefined }
              : prev,
          );
        }
        if (result.notes.length) notify(result.notes, result.type);
      } catch {
        // La otra pestaña escribió un borrador ilegible.
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [nivel]);

  useEffect(() => {
    return subscribeCatalogLiveSync(({ updates }) => {
      const current = selectedRef.current;
      const patched = { ...current };
      let touched = false;

      updates.forEach((update) => {
        const match = Object.entries(patched).find(
          ([, product]) => Number(product.idProduct) === Number(update.idProduct),
        );
        if (!match) return;
        const [id, product] = match;
        patched[id] = applyCatalogLiveUpdate(product, update);
        touched = true;
      });

      if (!touched) return;
      const result = reconcileBuild(patched);
      const priceNotes = Object.entries(result.next).flatMap(([id, product]) => {
        const before = current[id];
        if (!before || Number(before.price) === Number(product.price)) return [];
        const name = formatProductDisplayName(product.name);
        return [`Precio de ${name}: ${formatCurrency(product.price)}`];
      });
      setSelected(result.next);
      if (result.droppedStep) {
        setStepId(result.droppedStep);
        setDataModal((prev) =>
          prev.source === "pc-builder-finish"
            ? { ...prev, isOpen: false, children: undefined, source: undefined }
            : prev,
        );
      }
      const notes = [...priceNotes, ...result.notes];
      if (notes.length) notify(notes, priceNotes.length && result.type === "info" ? "info" : result.type);
    });
  }, [formatCurrency, nivel, setDataModal]);

  const step = BUILDER_STEPS.find((item) => item.id === stepId) ?? BUILDER_STEPS[0];
  const isEntry = nivel === "entrada";
  const isMid = nivel === "intermedia";
  const isPro = nivel === "profesional";
  const showSocket = step.id === "procesador" || step.id === "madre";
  const showCpuBrand = step.id === "madre";
  const showMemory = step.id === "ram";
  const socketLock = useMemo(() => {
    if (step.id !== "procesador" && step.id !== "madre") return null;
    const other = step.id === "procesador" ? selected.madre : selected.procesador;
    if (!other) return null;
    return pieceSocket(nivel, other);
  }, [nivel, step.id, selected.madre, selected.procesador]);
  const platformLock = useMemo(() => {
    if (step.id !== "procesador" && step.id !== "madre") return null;
    const other = step.id === "procesador" ? selected.madre : selected.procesador;
    if (!other) return null;
    return piecePlatformBrand(nivel, other);
  }, [nivel, step.id, selected.madre, selected.procesador]);
  const memoryLock = useMemo(() => {
    if (step.id !== "ram") return null;
    if (isPro) return proRamPlatform(selected);
    return isMid ? midRamPlatform(selected) : entryRamPlatform(selected);
  }, [isMid, isPro, step.id, selected]);
  const radiators = useMemo(() => {
    if (step.id === "cooling" && selected.gabinete) return declaredRadiators(selected.gabinete);
    if (step.id === "gabinete" && selected.cooling) return declaredRadiators(selected.cooling);
    return [];
  }, [step.id, selected.cooling, selected.gabinete]);
  const gpuLength =
    step.id === "gabinete" && selected.gpu ? declaredGpuLength(selected.gpu) : null;
  const gpuClearance =
    step.id === "gpu" && selected.gabinete ? declaredGpuClearance(selected.gabinete) : null;
  const cpuDraw = selected.procesador ? declaredDrawWatts(selected.procesador, "cpu") : null;
  const gpuDraw = selected.gpu ? declaredDrawWatts(selected.gpu, "gpu") : null;
  const supplyWatts = selected.fuente ? declaredSupplyWatts(selected.fuente) : null;
  const minSupply =
    step.id === "fuente" && cpuDraw != null && gpuDraw != null ? cpuDraw + gpuDraw : null;
  const maxDraw =
    step.id === "procesador" && supplyWatts != null && gpuDraw != null
      ? supplyWatts - gpuDraw
      : step.id === "gpu" && supplyWatts != null && cpuDraw != null
        ? supplyWatts - cpuDraw
        : null;
  const {
    products: pageItems,
    total: catalogCount,
    totalPages: pageCount,
    page: responsePage,
    marcas,
    sockets,
    memoryTypes,
    cpuBrands,
    loading,
    error: catalogError,
    retry: retryCatalog,
  } = useBuilderStepCatalog({
    stepId: step.id,
    nivel,
    page,
    query: appliedQuery,
    marcaIds,
    sort,
    branches,
    memoryType,
    cpuBrand,
    socket,
    socketLock,
    platformLock,
    memoryLock,
    radiators,
    gpuLength,
    gpuClearance,
    minSupply,
    maxDraw,
    excludeId:
      step.id === "extra" && selected.ssd
        ? String(selected.ssd.idProduct)
        : step.id === "ssd" && selected.extra
          ? String(selected.extra.idProduct)
          : null,
  });
  const currentPage = responsePage || page;
  const catalogPageRef = useRef(page);
  const scrollAfterPage = useRef(false);
  const catalogWasLoading = useRef(false);

  useLayoutEffect(() => {
    const container = getScrollContainer();
    if (!container) return;
    const previous = container.style.overflowAnchor;
    container.style.overflowAnchor = "none";
    return () => {
      container.style.overflowAnchor = previous;
    };
  }, []);

  useEffect(() => {
    if (catalogPageRef.current === page) return;
    catalogPageRef.current = page;
    scrollAfterPage.current = true;
  }, [page]);

  useLayoutEffect(() => {
    const wasLoading = catalogWasLoading.current;
    catalogWasLoading.current = loading;
    const startedLoading = loading && !wasLoading;
    const finishedLoading = !loading && wasLoading;
    if (startedLoading || (finishedLoading && scrollAfterPage.current)) {
      scrollBuilderCatalog();
    }
    if (finishedLoading) scrollAfterPage.current = false;
  }, [loading, pageItems]);

  const goToPage = (next: number) => {
    if (loading || next === currentPage) return;
    scrollAfterPage.current = true;
    scrollBuilderCatalog();
    setPage(next);
  };

  const resetStepFilters = () => {
    setQuery("");
    setAppliedQuery("");
    setMarcaIds([]);
    setSort(DEFAULT_SORT);
    setBranches([]);
    setMemoryType(null);
    setCpuBrand(null);
    setSocket(null);
    setPage(1);
    setFilterDraft(null);
    setFiltersOpen(false);
    setSortOpen(false);
  };

  const openFilters = () => {
    setSortOpen(false);
    setTimelineOpen(false);
    setFilterDraft({
      query,
      sort,
      marcaIds: [...marcaIds],
      cpuBrand,
      socket,
      memoryType,
      branches: [...branches],
    });
    setFiltersOpen(true);
  };

  const closeFilters = () => {
    setFilterDraft(null);
    setFiltersOpen(false);
  };

  const applyFilters = () => {
    if (filterDraft) {
      setQuery(filterDraft.query);
      setAppliedQuery(filterDraft.query.trim());
      setSort(filterDraft.sort === "1" ? "1" : DEFAULT_SORT);
      setMarcaIds(filterDraft.marcaIds);
      setCpuBrand(filterDraft.cpuBrand);
      setSocket(filterDraft.socket);
      setMemoryType(filterDraft.memoryType);
      setBranches(filterDraft.branches);
      setPage(1);
    }
    setFilterDraft(null);
    setFiltersOpen(false);
  };

  const otherFiltersOn = hasFiltersBesidesSearch({
    sort,
    marcaIds,
    cpuBrand,
    socket,
    memoryType,
    branches,
  });
  useEffect(() => {
    if (narrowFilters) return;
    const next = debouncedQuery.trim();
    setAppliedQuery((current) => (current === next ? current : next));
  }, [debouncedQuery, narrowFilters]);
  const clearSearchIfAlone = (draft?: FilterDraft | null) => {
    if (!appliedQuery) return;
    if (otherFiltersOn || (draft && hasFiltersBesidesSearch(draft))) return;
    setQuery("");
    setAppliedQuery("");
    setPage(1);
  };

  const hasActiveFilters =
    appliedQuery.length > 0 ||
    sort !== DEFAULT_SORT ||
    marcaIds.length > 0 ||
    Boolean(cpuBrand) ||
    Boolean(socket) ||
    Boolean(memoryType) ||
    branches.length > 0;

  const stepView = (): BuilderStepView => ({
    query,
    appliedQuery,
    page,
    marcaIds,
    sort,
    branches,
    memoryType,
    cpuBrand,
    socket,
  });
  viewRef.current = stepView();

  const showStepView = (view: BuilderStepView) => {
    const filtersDiffer =
      view.query !== query ||
      view.appliedQuery !== appliedQuery ||
      view.sort !== sort ||
      view.memoryType !== memoryType ||
      view.cpuBrand !== cpuBrand ||
      view.socket !== socket ||
      view.marcaIds.join(",") !== marcaIds.join(",") ||
      view.branches.join(",") !== branches.join(",");
    if (filtersDiffer) restoredPageRef.current = view.page;
    setQuery(view.query);
    setAppliedQuery(view.appliedQuery);
    setMarcaIds(view.marcaIds);
    setSort(view.sort);
    setBranches(view.branches);
    setMemoryType(view.memoryType);
    setCpuBrand(view.cpuBrand);
    setSocket(view.socket);
    setPage(view.page);
    setFilterDraft(null);
    setFiltersOpen(false);
    setSortOpen(false);
  };

  useEffect(() => {
    if (!hydrated) return;
    if (shownStepRef.current === stepId) return;
    if (!forgetViewsRef.current && shownStepRef.current) {
      writeBuilderStepView(nivel, shownStepRef.current, viewRef.current);
    }
    forgetViewsRef.current = false;
    shownStepRef.current = stepId;
    suppressViewWriteRef.current = true;
    const fromUrl = urlViewRef.current?.stepId === stepId ? urlViewRef.current.view : null;
    urlViewRef.current = null;
    showStepView(fromUrl ?? readBuilderStepView(nivel, stepId));
  }, [hydrated, nivel, stepId]);

  useEffect(() => {
    if (!hydrated || shownStepRef.current !== stepId) return;
    if (suppressViewWriteRef.current) {
      suppressViewWriteRef.current = false;
      return;
    }
    writeBuilderStepView(nivel, stepId, viewRef.current);
    publishBuilderUrl(nivel, stepId, viewRef.current);
  }, [hydrated, nivel, stepId, query, appliedQuery, page, marcaIds, sort, branches, memoryType, cpuBrand, socket]);

  useEffect(() => {
    const onPop = () => {
      const parsed = builderViewFromSearch(window.location.search);
      if (!parsed) return;
      urlViewRef.current = parsed;
      if (parsed.stepId === stepIdRef.current) {
        shownStepRef.current = parsed.stepId;
        suppressViewWriteRef.current = true;
        showStepView(parsed.view);
        return;
      }
      setStepId(parsed.stepId);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [query, appliedQuery, page, marcaIds, sort, branches, memoryType, cpuBrand, socket]);

  useEffect(() => {
    if (restoredPageRef.current != null) {
      const pageToKeep = restoredPageRef.current;
      restoredPageRef.current = null;
      setPage(pageToKeep);
      return;
    }
    setPage(1);
  }, [appliedQuery, marcaIds, sort, memoryType, cpuBrand, socket, branches, socketLock, platformLock, memoryLock, radiators, gpuLength, gpuClearance, minSupply, maxDraw, selected.ssd, selected.extra]);

  const total = Object.values(selected).reduce(
    (sum, product) =>
      sum +
      (Number(product.price) || 0) *
        Math.max(1, Math.floor(Number(product.quantity) || 1)),
    0,
  );
  const requiredSteps = BUILDER_STEPS.filter((item) => item.required);
  const readySteps = requiredSteps.filter((item) => selected[item.id]).length;
  const hasProgress =
    Object.keys(selected).length > 0 || stepId !== BUILDER_STEPS[0].id;

  const chooseProduct = (incoming: ProductI) => {
    const product = {
      ...incoming,
      quantity: Math.max(1, Math.floor(Number(incoming.quantity) || 1)),
    };
    const issue = selectionIssue(nivel, step.id, product, selected);
    if (issue) {
      notify(issue, "warning");
      return false;
    }

    const duplicate = Object.entries(selected).find(
      ([id, item]) =>
        id !== step.id && String(item.idProduct) === String(product.idProduct),
    );
    if (duplicate) {
      notify("Esa pieza ya está en otro paso de la build.", "warning");
      return false;
    }

    const others = Object.entries(selected)
      .filter(([id]) => id !== step.id)
      .map(([, item]) => item);
    const conflict = findDdrIncompatibility(product, others, dataCategories);
    if (conflict) {
      notify(conflict.message, "warning");
      return false;
    }

    const nextSelected = { ...selected, [step.id]: product };
    const dropped: string[] = [];
    let problem = firstBuildIssue(nivel, nextSelected);
    if (problem?.stepId === step.id) {
      notify(problem.message, "warning");
      return false;
    }
    while (problem && problem.stepId !== step.id && nextSelected[problem.stepId]) {
      delete nextSelected[problem.stepId];
      dropped.push(`${problem.message} Elígela de nuevo.`);
      problem = firstBuildIssue(nivel, nextSelected);
    }
    if (dropped.length) notify(dropped, "warning");
    setUndo(null);
    setSelected(nextSelected);
    const currentIndex = BUILDER_STEPS.findIndex((item) => item.id === step.id);
    const droppedStep = BUILDER_STEPS.find(
      (item) => selected[item.id] && !nextSelected[item.id],
    );
    const upcoming = BUILDER_STEPS.slice(currentIndex + 1).find(
      (item) => !nextSelected[item.id],
    );
    if (droppedStep) {
      setStepId(droppedStep.id);
    } else if (upcoming) {
      setStepId(upcoming.id);
    }
    return dropped.length === 0;
  };

  const clearOptional = (item: (typeof BUILDER_STEPS)[number]) => {
    if (item.required) return;
    setSelected((current) => {
      if (!current[item.id]) return current;
      const next = { ...current };
      delete next[item.id];
      return next;
    });
  };

  const requestProduct = (product: ProductI) => {
    const preview = { ...product, quantity: 1 };
    const issue = selectionIssue(nivel, step.id, preview, selected);
    if (issue) {
      notify(issue, "warning");
      return;
    }

    const duplicate = Object.entries(selected).find(
      ([id, item]) =>
        id !== step.id && String(item.idProduct) === String(product.idProduct),
    );
    if (duplicate) {
      notify("Esa pieza ya está en otro paso de la build.", "warning");
      return;
    }

    const others = Object.entries(selected)
      .filter(([id]) => id !== step.id)
      .map(([, item]) => item);
    const conflict = findDdrIncompatibility(preview, others, dataCategories);
    if (conflict) {
      notify(conflict.message, "warning");
      return;
    }

    if (!needsBranchSelector(product)) {
      chooseProduct({ ...product, quantity: 1 });
      return;
    }

    const dismiss = () =>
      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        children: undefined,
        source: undefined,
      }));

    setDataModal({
      isOpen: true,
      title: "",
      type: "success",
      showActions: false,
      replaceCurrent: true,
      source: "pc-builder-warehouse",
      message: (
        <BuilderWarehouseModal
          product={product}
          onChoose={({ product: picked, storeId, quantity }) => {
            const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
            const placed = chooseProduct({ ...picked, storeId, quantity: safeQty });
            if (placed) dismiss();
          }}
        />
      ),
      onClose: dismiss,
      onConfirm: dismiss,
    });
  };

  const dismissModal = (force = false) => {
    if (!force && finishingRef.current) return;
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      children: undefined,
      source: undefined,
    }));
  };

  const showFinishBlock = (block: {
    stepId: string;
    message: string;
    confirmLabel: string;
  }) => {
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Aún no puedes finalizar",
      message: block.message,
      showActions: true,
      confirmLabel: block.confirmLabel,
      cancelLabel: "Cerrar",
      replaceCurrent: true,
      source: "pc-builder-finish-block",
      onClose: dismissModal,
      onConfirm: () => {
        setStepId(block.stepId);
        dismissModal();
      },
    });
  };

  const currentPieces = () => {
    const current = selectedRef.current;
    const missing = BUILDER_STEPS.filter((item) => item.required && !current[item.id]);
    if (missing.length) {
      showFinishBlock({
        stepId: missing[0].id,
        message: `Faltan piezas obligatorias: ${joinLabels(missing.map((item) => item.label))}. Elige cada una para poder finalizar.`,
        confirmLabel: `Elegir ${missing[0].label}`,
      });
      return null;
    }
    const broken = firstBuildIssue(nivel, current);
    if (broken) {
      showFinishBlock({
        stepId: broken.stepId,
        message: broken.message,
        confirmLabel: "Revisar",
      });
      return null;
    }
    return BUILDER_STEPS.map((item) => current[item.id]).filter(
      (item): item is ProductI => Boolean(item),
    );
  };

  const addBuildToCart = async () => {
    if (finishingRef.current) return false;
    const pieces = currentPieces();
    if (!pieces) return false;
    finishingRef.current = true;
    setFinishing(true);
    try {
      const confirmed = await confirmOfficialBuild(nivel, selectedRef.current);
      if (!confirmed) {
        notify("No se pudo confirmar el armado. Intenta de nuevo.", "error");
        return false;
      }
      if (!confirmed.ok) {
        notify(confirmed.message, "warning");
        return false;
      }
      const official = confirmed.pieces.map((piece) => piece.product);
      setSelected(selectedFromConfirmed(confirmed.pieces));
      for (const product of official) {
        const requested = Math.max(1, Number(product.quantity) || 1);
        const result = await addToCart(product, {
          quantity: requested,
          quantityMode: "increment",
          showFeedback: false,
        });
        if (!result.ok) {
          if (result.reason === "auth" || result.reason === "incompatible") return false;
          notify(
            result.reason === "stock"
              ? `${productLabel(product)} no tiene stock en esa bodega.`
              : `No se pudo agregar ${productLabel(product)}.`,
            "error",
          );
          return false;
        }
      }
      dismissModal(true);
      return true;
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  };

  const finishActions = useRef({
    add: addBuildToCart,
    quote: async () => {
      const pieces = currentPieces();
      if (!pieces) return;
      const confirmed = await confirmOfficialBuild(nivel, selectedRef.current);
      if (!confirmed) {
        notify("No se pudo confirmar el armado. Intenta de nuevo.", "error");
        return;
      }
      if (!confirmed.ok) {
        notify(confirmed.message, "warning");
        return;
      }
      const official = selectedFromConfirmed(confirmed.pieces);
      setSelected(official);
      dismissModal();
      startQuote(BUILDER_STEPS.map((step) => official[step.id]).filter((item): item is ProductI => Boolean(item)));
    },
  });
  finishActions.current = {
    add: addBuildToCart,
    quote: async () => {
      const pieces = currentPieces();
      if (!pieces) return;
      const confirmed = await confirmOfficialBuild(nivel, selectedRef.current);
      if (!confirmed) {
        notify("No se pudo confirmar el armado. Intenta de nuevo.", "error");
        return;
      }
      if (!confirmed.ok) {
        notify(confirmed.message, "warning");
        return;
      }
      const official = selectedFromConfirmed(confirmed.pieces);
      setSelected(official);
      dismissModal();
      startQuote(BUILDER_STEPS.map((step) => official[step.id]).filter((item): item is ProductI => Boolean(item)));
    },
  };

  const openFinish = () => {
    if (!currentPieces()) return;

    setDataModal({
      isOpen: true,
      title: "¿Qué quieres hacer con esta PC?",
      type: "success",
      showActions: false,
      replaceCurrent: true,
      source: "pc-builder-finish",
      message: (
        <BuilderFinishModal
          onCart={() => finishActions.current.add()}
          onQuote={() => {
            finishActions.current.quote();
          }}
        />
      ),
      onClose: dismissModal,
      onConfirm: dismissModal,
    });
  };

  const askClearProgress = () => {
    if (!hasProgress || finishing || quoting) return;
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Borrar todo el progreso",
      message: `Se van a quitar todas las piezas de ${title}. El carrito y las otras PC no se modifican.`,
      showActions: true,
      confirmLabel: "Sí, borrar",
      cancelLabel: "Cancelar",
      onClose: dismissModal,
      onConfirm: () => {
        const snapshot: ClearedBuild = {
          stepId,
          selected: { ...selected },
          expiresAt: Date.now() + UNDO_MS,
        };
        setSelected({});
        setStepId(BUILDER_STEPS[0].id);
        forgetViewsRef.current = true;
        clearBuilderStepViews(nivel);
        resetStepFilters();
        setUndo(snapshot);
        setUndoLeft(UNDO_MS);
        dismissModal();
      },
    });
  };

  useEffect(() => {
    if (!undo) return;
    const tick = () => {
      const left = Math.max(0, undo.expiresAt - Date.now());
      setUndoLeft(left);
      if (left <= 0) setUndo(null);
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [undo]);

  useEffect(() => {
    if (!undo) return;
    const node = document.getElementById("pc-builder-undo");
    const container = document.getElementById("scroll-container");
    if (!node) return;
    if (!container) {
      node.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const header =
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--app-header-sticky-height",
        ),
      ) || 0;
    const top =
      node.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      header -
      12;
    container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [undo]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 980px)");
    const sync = () => setDrawerLayout(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (narrowFilters) return;
    setFiltersOpen(false);
    setSortOpen(false);
    setFilterDraft(null);
  }, [narrowFilters]);

  useEffect(() => {
    if (!timelineOpen && !filtersOpen && !sortOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (sortOpen) {
        setSortOpen(false);
        return;
      }
      if (filtersOpen) {
        setFilterDraft(null);
        setFiltersOpen(false);
        return;
      }
      setTimelineOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [timelineOpen, filtersOpen, sortOpen]);

  const restoreProgress = () => {
    if (!undo || undo.expiresAt <= Date.now()) return;
    setSelected(undo.selected);
    setStepId(undo.stepId);
    setUndo(null);
  };

  const timelinePanel = (
    <>
      {timelineOpen ? (
        <button
          type="button"
          className={styles.timelineBackdrop}
          aria-label="Cerrar la línea de tiempo"
          onClick={() => setTimelineOpen(false)}
        />
      ) : null}
      <aside
        id="pc-builder-timeline"
        className={cx(styles.side, timelineOpen && styles.timelineOpen)}
      >
        <div className={styles.timelineHead}>
          <strong>{title}</strong>
          <button type="button" aria-label="Cerrar" onClick={() => setTimelineOpen(false)}>
            X
          </button>
        </div>
        <div className={styles.progress}>
          <div className={styles.progressMeta}>
            <strong>Armado</strong>
            <span>
              {readySteps}/{requiredSteps.length}
            </span>
          </div>
          <div className={styles.progressTrack} aria-hidden>
            <span style={{ width: `${(readySteps / requiredSteps.length) * 100}%` }} />
          </div>
        </div>
        <div className={styles.timelineScroll}>
          <ol className={styles.steps}>
            {BUILDER_STEPS.map((item, index) => {
              const picked = selected[item.id];
              const isLast = index === BUILDER_STEPS.length - 1;
              const detail = picked
                ? [productLabel(picked), chosenBranch(picked)].filter(Boolean).join(" · ")
                : item.required
                  ? "Elige uno"
                  : "Puedes omitirlo";
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={cx(
                      styles.step,
                      item.id === step.id && styles.active,
                      picked && styles.done,
                    )}
                    onClick={() => {
                      setStepId(item.id);
                      setTimelineOpen(false);
                    }}
                  >
                    <span className={styles.rail}>
                      <span className={styles.marker}>
                        {picked ? <MdCheck size={16} aria-hidden /> : index + 1}
                      </span>
                      {isLast ? null : <span className={styles.line} />}
                    </span>
                    <span className={styles.stepCard}>
                      <span className={styles.stepTop}>
                        <strong>{item.label}</strong>
                        <em>
                          {picked ? "Listo" : item.required ? "Obligatorio" : "Opcional"}
                        </em>
                      </span>
                      <span className={styles.stepDetail}>{detail}</span>
                    </span>
                  </button>
                  {picked && !item.required ? (
                    <button
                      type="button"
                      className={styles.unpick}
                      onClick={() => clearOptional(item)}
                    >
                      Deseleccionar {formatProductDisplayName(picked.name)} de {item.label}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
        <div className={styles.timelineFoot}>
          <div className={styles.sideTotal}>
            <span>Costo de tu PC</span>
            <strong>{formatCurrency(total)}</strong>
          </div>
          <button
            type="button"
            className={styles.finish}
            onClick={openFinish}
            disabled={finishing || quoting}
            aria-busy={finishing || quoting}
          >
            {finishing ? (
              <BusyLabel label="Agregando..." />
            ) : quoting ? (
              <BusyLabel label="Generando..." />
            ) : (
              "Finalizar"
            )}
          </button>
          <button
            type="button"
            className={styles.clear}
            onClick={askClearProgress}
            disabled={!hasProgress || finishing || quoting}
          >
            Borrar progreso
          </button>
        </div>
      </aside>
    </>
  );

  const sortOptions: Array<{ value: "" | "1" | "2"; label: string }> = [
    { value: "2", label: "Menor precio" },
    { value: "1", label: "Mayor precio" },
  ];

  const filterPanel =
    filtersOpen && filterDraft
      ? createPortal(
          <>
            <button
              type="button"
              className={styles.filterOverlay}
              aria-label="Cerrar filtros"
              onClick={closeFilters}
            />
            <aside className={styles.filterDrawer} role="dialog" aria-label="Filtros">
              <div className={styles.filterDrawerHead}>
                <strong>Filtros</strong>
                <button type="button" aria-label="Cerrar" onClick={closeFilters}>
                  X
                </button>
              </div>
              <div className={styles.filterDrawerBody}>
                <div className={styles.filterFields}>
                  <label>
                    Buscar
                    <span className={styles.search}>
                      <input
                        value={filterDraft.query}
                        onChange={(event) => {
                          const value = event.target.value;
                          setFilterDraft((current) =>
                            current ? { ...current, query: value } : current,
                          );
                          if (value.trim() === "") clearSearchIfAlone(filterDraft);
                        }}
                        placeholder="Buscar modelo, clave, SKU o UPC"
                        aria-label="Buscar en esta categoría"
                      />
                      {filterDraft.query ? (
                        <button
                          type="button"
                          className={styles.searchClear}
                          aria-label="Borrar búsqueda"
                          onClick={() => {
                            setFilterDraft((current) =>
                              current ? { ...current, query: "" } : current,
                            );
                            clearSearchIfAlone(filterDraft);
                          }}
                        >
                          X
                        </button>
                      ) : null}
                    </span>
                  </label>
                  <label>
                    Ordenar
                    <FloatSelect
                      name="Ordenar"
                      value={filterDraft.sort}
                      options={sortOptions}
                      onChange={(sort) =>
                        setFilterDraft((current) => (current ? { ...current, sort } : current))
                      }
                    />
                  </label>
                  {marcas.length > 0 && (
                    <div className={styles.filterField}>
                      <span>Marca</span>
                      <MultiFilterSelect
                        name="Marca"
                        emptyLabel="Todas"
                        options={marcas.map((marca) => ({ value: marca.id, label: marca.name }))}
                        selected={filterDraft.marcaIds}
                        onChange={(marcaIds) =>
                          setFilterDraft((current) => (current ? { ...current, marcaIds } : current))
                        }
                      />
                    </div>
                  )}
                  {showCpuBrand && cpuBrands.length > 0 && (
                    <label>
                      Marca del procesador
                      <FloatSelect
                        name="Marca del procesador"
                        value={filterDraft.cpuBrand ?? ""}
                        options={[
                          { value: "", label: "Todas" },
                          ...cpuBrands.map((brand) => ({ value: brand, label: brand })),
                        ]}
                        onChange={(cpuBrand) =>
                          setFilterDraft((current) =>
                            current
                              ? {
                                  ...current,
                                  cpuBrand: (cpuBrand || null) as ProcessorBrand | null,
                                }
                              : current,
                          )
                        }
                      />
                    </label>
                  )}
                  {showSocket && sockets.length > 0 && (
                    <label>
                      Socket
                      <FloatSelect
                        name="Socket"
                        value={filterDraft.socket ?? ""}
                        options={[
                          { value: "", label: "Todos" },
                          ...sockets.map((item) => ({ value: item, label: item })),
                        ]}
                        onChange={(socket) =>
                          setFilterDraft((current) =>
                            current ? { ...current, socket: socket || null } : current,
                          )
                        }
                      />
                    </label>
                  )}
                  {showMemory && memoryTypes.length > 0 && (
                    <label>
                      Tipo de memoria
                      <FloatSelect
                        name="Tipo de memoria"
                        value={filterDraft.memoryType ?? ""}
                        options={[
                          { value: "", label: "Todos" },
                          ...memoryTypes.map((item) => ({ value: item, label: item })),
                        ]}
                        onChange={(memoryType) =>
                          setFilterDraft((current) =>
                            current ? { ...current, memoryType: memoryType || null } : current,
                          )
                        }
                      />
                    </label>
                  )}
                  <div className={styles.filterField}>
                    <span>Bodega</span>
                    <MultiFilterSelect
                      name="Bodega"
                      emptyLabel="Todas"
                      options={BRANCH_STOCK_FILTER_OPTIONS.map((branch) => ({
                        value: branch.id,
                        label: branch.label,
                      }))}
                      selected={filterDraft.branches}
                      onChange={(branches) =>
                        setFilterDraft((current) => (current ? { ...current, branches } : current))
                      }
                    />
                  </div>
                  <button type="button" className={styles.filterReset} onClick={resetStepFilters}>
                    Resetear filtro
                  </button>
                </div>
              </div>
              <div className={styles.filterDrawerFoot}>
                <button type="button" onClick={applyFilters} disabled={loading} aria-busy={loading}>
                  {loading ? <BusyLabel label="Aplicando..." /> : "Aplicar filtros"}
                </button>
              </div>
            </aside>
          </>,
          document.body,
        )
      : null;

  const sortPanel = sortOpen
    ? createPortal(
        <>
          <button
            type="button"
            className={styles.sortOverlay}
            aria-label="Cerrar orden"
            onClick={() => setSortOpen(false)}
          />
          <div className={styles.sortSheet} role="dialog" aria-label="Ordenar por">
            <div className={styles.sortSheetHead}>
              <strong>Ordenar por</strong>
              <button type="button" aria-label="Cerrar" onClick={() => setSortOpen(false)}>
                X
              </button>
            </div>
            <div className={styles.sortSheetList}>
              {sortOptions.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  className={sort === option.value ? styles.sortOptionOn : undefined}
                  onClick={() => {
                    setSort(option.value);
                    setSortOpen(false);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </>,
        document.body,
      )
    : null;

  return (
    <section className={className ?? styles.root}>
      {undo ? (
        <div className={styles.undo} id="pc-builder-undo" role="status">
          <p>Se borró el progreso de esta PC.</p>
          <button type="button" onClick={restoreProgress}>
            Deshacer · {Math.max(1, Math.ceil(undoLeft / 1000))}s
          </button>
          <span className={styles.undoMeter} aria-hidden>
            <span style={{ width: `${Math.max(0, (undoLeft / UNDO_MS) * 100)}%` }} />
          </span>
        </div>
      ) : null}
      <header className={styles.stage}>
        <div className={styles.poster}>
          {levelImage ? <img src={levelImage} alt="" /> : null}
        </div>
        <div className={styles.stageCopy}>
          <p>Arma tu PC</p>
          <h1>{title}</h1>
          <div className={styles.stageMeter} aria-hidden>
            <span
              style={{
                width: `${(readySteps / Math.max(requiredSteps.length, 1)) * 100}%`,
              }}
            />
          </div>
          <span>
            {readySteps} de {requiredSteps.length} piezas obligatorias
          </span>
          <Link href="/arma-tu-pc-gamer">Cambiar nivel</Link>
        </div>
        <div className={styles.stageTotal}>
          <small>Costo de tu PC</small>
          <strong>{formatCurrency(total)}</strong>
          <button type="button" onClick={openFinish} disabled={finishing || quoting} aria-busy={finishing || quoting}>
            {finishing ? (
              <BusyLabel label="Agregando..." />
            ) : quoting ? (
              <BusyLabel label="Generando..." />
            ) : (
              "Finalizar"
            )}
          </button>
        </div>
      </header>

      <div className={styles.body}>
      <div className={styles.catalog}>
        <div className={styles.toolbar} id="pc-builder-catalog">
          <div>
            <h2>{step.label}</h2>
            {loading ? (
              <p className={styles.status} role="status">
                <MdAutorenew className={styles.spin} size={16} aria-hidden />
                Cargando catálogo...
              </p>
            ) : (
              <p>
                {catalogCount} producto{catalogCount === 1 ? "" : "s"}
              </p>
            )}
          </div>
          <div className={styles.searchRow}>
            <div className={styles.search}>
              <input
                value={query}
                onChange={(event) => {
                  const value = event.target.value;
                  setQuery(value);
                  if (value.trim() === "") clearSearchIfAlone();
                  if (value.trim() === "") setAppliedQuery("");
                }}
                placeholder="Buscar modelo, clave, SKU o UPC"
                aria-label="Buscar en esta categoría"
              />
              {query ? (
                <button
                  type="button"
                  className={styles.searchClear}
                  aria-label="Borrar búsqueda"
                  onClick={() => {
                    setQuery("");
                    setAppliedQuery("");
                  }}
                >
                  X
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <div className={styles.edgeActions} id="pc-builder-edge">
          <button
            type="button"
            className={hasActiveFilters ? styles.edgeOn : undefined}
            aria-expanded={filtersOpen}
            aria-label={hasActiveFilters ? "Filtros, filtros activos" : "Filtros"}
            onClick={openFilters}
          >
            <MdFilterList size={20} aria-hidden />
            <span>Filtros</span>
            {hasActiveFilters ? <span className={styles.filterDot} aria-hidden /> : null}
          </button>
          <button
            type="button"
            aria-expanded={timelineOpen}
            aria-controls="pc-builder-timeline"
            onClick={() => setTimelineOpen(true)}
          >
            <span>Tu PC</span>
            <strong>
              {readySteps}/{requiredSteps.length}
            </strong>
          </button>
        </div>
        <div className={styles.filterBar} id="pc-builder-filterbar">
          <button
            type="button"
            className={sort !== DEFAULT_SORT ? styles.filterBarOn : undefined}
            onClick={() => {
              setFiltersOpen(false);
              setFilterDraft(null);
              setTimelineOpen(false);
              setSortOpen(true);
            }}
          >
            <MdArrowDropDown size={24} aria-hidden />
            <span>Ordenar</span>
          </button>
          <span className={styles.filterBarDivider} aria-hidden />
          <button
            type="button"
            className={hasActiveFilters ? styles.filterBarOn : undefined}
            aria-expanded={filtersOpen}
            aria-label={hasActiveFilters ? "Filtrar, filtros activos" : "Filtrar"}
            onClick={openFilters}
          >
            <MdFilterList size={22} aria-hidden />
            <span>Filtrar</span>
            {hasActiveFilters ? <span className={styles.filterDot} aria-hidden /> : null}
          </button>
        </div>
        <div className={styles.filters}>
          {marcas.length > 0 && (
            <div className={styles.brands}>
              <span>Marca</span>
              {marcas.map((marca) => {
                const checked = marcaIds.includes(marca.id);
                return (
                  <label key={marca.id} className={checked ? styles.on : undefined}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setMarcaIds((current) =>
                          current.includes(marca.id)
                            ? current.filter((id) => id !== marca.id)
                            : [...current, marca.id],
                        )
                      }
                    />
                    {marca.name}
                  </label>
                );
              })}
            </div>
          )}
          <label className={sort !== DEFAULT_SORT ? styles.on : undefined}>
            Precio
            <FloatSelect
              name="Precio"
              value={sort}
              options={sortOptions}
              onChange={setSort}
            />
          </label>
          {showCpuBrand && cpuBrands.length > 0 && (
            <label className={cpuBrand ? styles.on : undefined}>
              Marca del procesador
              <FloatSelect
                name="Marca del procesador"
                value={cpuBrand ?? ""}
                options={[
                  { value: "", label: "Todas" },
                  ...cpuBrands.map((brand) => ({ value: brand, label: brand })),
                ]}
                onChange={(brand) => setCpuBrand((brand || null) as ProcessorBrand | null)}
              />
            </label>
          )}
          {showSocket && sockets.length > 0 && (
            <label className={socket ? styles.on : undefined}>
              Socket
              <FloatSelect
                name="Socket"
                value={socket ?? ""}
                options={[
                  { value: "", label: "Todos" },
                  ...sockets.map((item) => ({ value: item, label: item })),
                ]}
                onChange={(next) => setSocket(next || null)}
              />
            </label>
          )}
          {showMemory && memoryTypes.length > 0 && (
            <label className={memoryType ? styles.on : undefined}>
              Tipo de memoria
              <FloatSelect
                name="Tipo de memoria"
                value={memoryType ?? ""}
                options={[
                  { value: "", label: "Todos" },
                  ...memoryTypes.map((item) => ({ value: item, label: item })),
                ]}
                onChange={(next) => setMemoryType(next || null)}
              />
            </label>
          )}
          <button type="button" onClick={resetStepFilters}>
            Resetear filtro
          </button>
        </div>
        <div className={styles.branches}>
          {BRANCH_STOCK_FILTER_OPTIONS.map((branch) => (
            <label key={branch.id} className={branches.includes(branch.id) ? styles.on : undefined}>
              <input
                type="checkbox"
                checked={branches.includes(branch.id)}
                onChange={() =>
                  setBranches((prev) =>
                    prev.includes(branch.id)
                      ? prev.filter((id) => id !== branch.id)
                      : [...prev, branch.id],
                  )
                }
              />
              {branch.label}
            </label>
          ))}
        </div>
        <p className={styles.live}>
          {isEntry
            ? "PC de entrada: modelos, socket, memoria y fuente según la lista. Precios y stock en tiempo real."
            : isMid
              ? "PC intermedia: procesador, chipset, video, gabinete, fuente y enfriamiento según la lista. Precios y stock en tiempo real."
              : isPro
                ? "PC profesional: procesador, chipset, video, gabinete, fuente y enfriamiento según la lista. Precios y stock en tiempo real."
                : "Precios y stock del catálogo, en tiempo real."}
        </p>
        <div className={styles.grid} id="pc-builder-grid" aria-busy={loading}>
          {loading ? (
            <div className={styles.loading} role="status">
              <MdAutorenew className={styles.spin} size={72} aria-hidden />
              <span>Cargando catálogo...</span>
            </div>
          ) : catalogError ? (
            <div className={styles.empty}>
              <p>No se pudo cargar el catálogo.</p>
              <button type="button" className={styles.retry} onClick={retryCatalog}>
                Reintentar
              </button>
            </div>
          ) : catalogCount === 0 ? (
            <p className={styles.emptyNotice} role="status">
              <MdInbox size={52} aria-hidden />
              <span>Sin contenido disponible.</span>
            </p>
          ) : (
            pageItems.map((product) => {
              const active =
                String(selected[step.id]?.idProduct) === String(product.idProduct);
              const stock = Number(product.stock) || 0;
              const sku = String(product.sku ?? "").trim();
              const clave = String(product.idProductExt ?? "").trim();
              const code = sku ? `SKU: ${sku}` : clave ? `Clave: ${clave}` : "";
              const stockLabel =
                stock <= 0
                  ? "Sin stock"
                  : stock < 10
                    ? `¡Solo ${stock} pzas!`
                    : `${stock} pzas.`;
              return (
                <article
                  key={product.idProduct}
                  className={cx(styles.card, active && styles.selected)}
                >
                  <button
                    type="button"
                    className={styles.cardMedia}
                    onClick={() => requestProduct(product)}
                  >
                    {active ? <span className={styles.picked}>Elegido</span> : null}
                    <img
                      src={productImage(product)}
                      alt={formatProductDisplayName(product.name)}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                  <div className={styles.cardBody}>
                    <button
                      type="button"
                      className={styles.cardName}
                      onClick={() => requestProduct(product)}
                    >
                      {formatProductDisplayName(product.name)}
                    </button>
                    {code ? <span className={styles.cardSku}>{code}</span> : null}
                    <div className={styles.cardStock}>
                      <span
                        className={cx(
                          styles.stockDot,
                          stock <= 0
                            ? styles.stockOut
                            : stock < 10
                              ? styles.stockLow
                              : styles.stockHigh,
                        )}
                      />
                      <span>{stockLabel}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={styles.price}
                    onClick={() => requestProduct(product)}
                  >
                    {formatCurrency(product.price)}
                  </button>
                  {active && !step.required ? (
                    <button
                      type="button"
                      className={styles.unpickCard}
                      onClick={() => clearOptional(step)}
                    >
                      Deseleccionar {formatProductDisplayName(product.name)} de {step.label}
                    </button>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
        {catalogCount > PAGE_SIZE ? (
          <nav className={styles.pager} aria-label="Páginas del catálogo">
            <button
              type="button"
              disabled={loading || currentPage <= 1}
              aria-busy={loading}
              onClick={(event) => {
                event.currentTarget.blur();
                goToPage(currentPage - 1);
              }}
            >
              Anterior
            </button>
            {pageNumbers(currentPage, pageCount).map((number) => (
              <button
                key={number}
                type="button"
                className={number === currentPage ? styles.current : undefined}
                aria-current={number === currentPage ? "page" : undefined}
                aria-busy={loading || undefined}
                disabled={loading}
                onClick={(event) => {
                  event.currentTarget.blur();
                  goToPage(number);
                }}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              disabled={loading || currentPage >= pageCount}
              aria-busy={loading}
              onClick={(event) => {
                event.currentTarget.blur();
                goToPage(currentPage + 1);
              }}
            >
              Siguiente
            </button>
          </nav>
        ) : null}
        <div className={styles.bottomBar}>
          <small>Costo de tu PC</small>
          <strong>{formatCurrency(total)}</strong>
          <button type="button" onClick={openFinish} disabled={finishing || quoting} aria-busy={finishing || quoting}>
            {finishing ? (
              <BusyLabel label="Agregando..." />
            ) : quoting ? (
              <BusyLabel label="Generando..." />
            ) : (
              "Finalizar"
            )}
          </button>
        </div>
      </div>

      {drawerLayout ? createPortal(timelinePanel, document.body) : timelinePanel}
      {filterPanel}
      {sortPanel}
      </div>
    </section>
  );
}
