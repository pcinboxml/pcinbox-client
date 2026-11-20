"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MdArrowDropDown, MdAutorenew, MdBlock, MdCheck, MdClose, MdFilterList, MdInbox, MdSwapHoriz } from "react-icons/md";
import ProductI from "@/app/interfaces/products/product.interface";
import useAddToCart from "@/app/hooks/useAddToCart";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import BuilderFinishModal from "../BuilderFinishModal";
import BuilderNotice, { type BuilderChange, type BuilderNote } from "../BuilderNotice";
import BuilderWarehouseModal from "../BuilderWarehouseModal";
import useBuilderQuote from "../useBuilderQuote";
import { useBodyClass } from "@/app/hooks/useBodyClass";
import useDebounced from "@/app/hooks/useDebounced";
import { useMaxWidth } from "@/app/hooks/useMaxWidth";
import { usePcLevelImages } from "@/app/hooks/useBannerVersions";
import type { PcLevel } from "@/app/lib/bannerVersions";
import { needsBranchSelector } from "@/app/utils/branchSelectorModal";
import { getBranchDisplayName, resolveProductBranchLabel } from "@/app/utils/branchDisplay";
import { filterPurchasableBranchStocks } from "@/app/utils/checkoutProviders";
import { subscribeCatalogLiveSync } from "@/app/utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdate } from "@/app/utils/catalogLiveSync.utils";
import { resolveProductMaxStock } from "@/app/utils/cartLineHelpers";
import { findDdrIncompatibility } from "@/app/utils/componentCompatibility";
import { formatProductDisplayName } from "@/app/utils/productDisplayName";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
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
import { declaredDrawWatts, declaredGpuClearance, declaredGpuLength, declaredRadiators, declaredSupplyWatts, firstBuildIssue, livePieceVerdict, piecePlatformBrand, pieceSocket, selectionIssue, sellableIssue } from "../builderFit";
import { isLiquidCooler } from "../radiatorFit";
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
  const target = document.getElementById("pc-builder-catalog");
  if (!target) return;
  const header =
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--app-header-sticky-height",
      ),
    ) || 0;
  const offset = header + 12;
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

function pieceQuantity(product: ProductI) {
  return Math.max(1, Math.floor(Number(product.quantity) || 1));
}

/** Texto corto de cantidad para badges/detalle cuando qty > 1. */
function qtyLabel(product: ProductI) {
  const qty = pieceQuantity(product);
  return qty > 1 ? `×${qty}` : "";
}

function otherBranches(product: ProductI) {
  const chosen = Number(product.storeId);
  if (!Number.isFinite(chosen) || chosen <= 0) return undefined;
  return filterPurchasableBranchStocks(product.providerId, product.product_stock ?? [])
    .filter(
      (row) =>
        Number(row.stock) > 0 && Number(row.branches?.idBranche ?? row.branchId) !== chosen,
    )
    .map((row) => ({ branch: getBranchDisplayName(row), stock: Math.floor(Number(row.stock)) }));
}

/** Precio y cantidad deciden si hay aviso; el stock solo acompaña para explicar la cantidad. */
function pieceChange(
  stepId: string,
  before: ProductI | undefined,
  after: ProductI,
  removed?: string,
  compat = false,
): BuilderChange | null {
  if (!before) return null;
  const priceBefore = Number(before.price);
  const priceAfter = Number(after.price);
  const priceMoved =
    Number.isFinite(priceBefore) &&
    Number.isFinite(priceAfter) &&
    Math.abs(priceBefore - priceAfter) >= 0.01;
  const qtyBefore = pieceQuantity(before);
  const qtyAfter = removed ? qtyBefore : pieceQuantity(after);
  if (!removed && !priceMoved && qtyBefore === qtyAfter) return null;
  const stockBefore = resolveProductMaxStock(before);
  const stockAfter = Math.max(0, resolveProductMaxStock(after));
  const shortOfStock = !compat && (qtyAfter < qtyBefore || (removed != null && stockAfter < qtyBefore));
  return {
    step: BUILDER_STEPS.find((item) => item.id === stepId)?.label ?? "Pieza",
    name: formatProductDisplayName(before.name),
    branch: chosenBranch(before),
    image: productImage(before),
    price: priceMoved ? { before: priceBefore, after: priceAfter } : undefined,
    stock:
      !compat && (stockBefore !== stockAfter || qtyBefore !== qtyAfter)
        ? { before: stockBefore, after: stockAfter }
        : undefined,
    quantity: qtyBefore !== qtyAfter ? { before: qtyBefore, after: qtyAfter } : undefined,
    removed,
    compat: compat || undefined,
    others: shortOfStock ? otherBranches(after) : undefined,
    cost: Number.isFinite(priceBefore) ? { price: priceBefore, quantity: qtyBefore } : undefined,
  };
}

function compatChange(stepId: string, product: ProductI, reason: string, tail: string) {
  return pieceChange(stepId, product, product, `${reason} ${tail}`.trim(), true) as BuilderChange;
}

function stepLabel(stepId: string) {
  return BUILDER_STEPS.find((item) => item.id === stepId)?.label ?? "Pieza";
}

function pieceCard(stepId: string, product: ProductI): BuilderChange {
  return {
    step: stepLabel(stepId),
    name: formatProductDisplayName(product.name),
    branch: chosenBranch(product),
    image: productImage(product),
    compat: true,
  };
}

function pieceDescription(product: ProductI): string {
  const raw = String(product.description ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return "";
  return raw.length > 180 ? `${raw.slice(0, 177).trimEnd()}…` : raw;
}

/** Aviso rico cuando confirm dice que la pieza ya no está en el catálogo. */
function missingCatalogChange(stepId: string, product: ProductI): BuilderChange {
  return {
    step: stepLabel(stepId),
    name: formatProductDisplayName(product.name || product.description),
    branch: chosenBranch(product),
    image: productImage(product),
    description: pieceDescription(product),
    removed: "Esa pieza no está en el catálogo.",
  };
}

function emptyCategoryNote(stepId: string): BuilderChange {
  return {
    step: stepLabel(stepId),
    name: "Sin productos en el catálogo",
    branch: "",
    removed: "No hay productos en esta categoría para este nivel.",
  };
}

function noteFromConfirmFail(
  confirmed: { stepId?: string; message: string },
  selected: Record<string, ProductI>,
): BuilderNote {
  const stepId = confirmed.stepId;
  const product = stepId ? selected[stepId] : undefined;
  const folded = confirmed.message.toLowerCase();
  if (product && /no est[aá] en el cat[aá]logo/.test(folded)) {
    return missingCatalogChange(stepId!, product);
  }
  if (/sin productos|no hay productos/.test(folded) && stepId) {
    return emptyCategoryNote(stepId);
  }
  return confirmed.message;
}

/** Pasos cuyas piezas pueden chocar con la del paso indicado. */
const FIT_PARTNERS: Record<string, string[]> = {
  procesador: ["madre", "fuente", "gpu"],
  madre: ["procesador", "ram"],
  ram: ["madre", "procesador"],
  cooling: ["gabinete"],
  gabinete: ["cooling", "gpu"],
  gpu: ["gabinete", "fuente", "procesador"],
  fuente: ["procesador", "gpu"],
};

type PickPiece = { stepId: string; product: ProductI };

type PickImpact = {
  /** Motivo por el que la pieza no se puede elegir. */
  blocked: string | null;
  /** El bloqueo es por stock o disponibilidad, no por compatibilidad. */
  stock?: boolean;
  /** Piezas ya elegidas con las que choca cuando está bloqueada. */
  clashes: PickPiece[];
  /** Piezas ya elegidas que habría que quitar. */
  drops: (PickPiece & { reason: string })[];
};

function buildChanges(before: Record<string, ProductI>, after: Record<string, ProductI>) {
  return BUILDER_STEPS.flatMap((step) => {
    const next = after[step.id];
    const change = next ? pieceChange(step.id, before[step.id], next) : null;
    return change ? [change] : [];
  });
}

function changesLevel(changes: BuilderChange[]): "info" | "warning" {
  return changes.some((change) => change.quantity || change.removed) ? "warning" : "info";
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
  /** Pasos marcados con Omitir; permiten finalizar sin pieza. */
  omitted: string[];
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

function sanitizeOmitted(value: unknown, selected: Record<string, ProductI>): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(BUILDER_STEPS.map((step) => step.id));
  const seen = new Set<string>();
  const omitted: string[] = [];
  for (const item of value) {
    const id = String(item ?? "").trim();
    if (!allowed.has(id) || selected[id] || seen.has(id)) continue;
    seen.add(id);
    omitted.push(id);
  }
  return omitted;
}

function resumeStep(selected: Record<string, ProductI>, omitted: string[] = []) {
  const skipped = new Set(omitted);
  return (
    BUILDER_STEPS.find((step) => !selected[step.id] && !skipped.has(step.id))?.id ??
    BUILDER_STEPS[0].id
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
  if (!raw) return { stepId: BUILDER_STEPS[0].id, selected: {}, omitted: [] };
  const parsed = JSON.parse(raw) as {
    stepId?: unknown;
    selected?: unknown;
    omitted?: unknown;
  };
  const selected = sanitizeSelected(
    parsed && typeof parsed.selected === "object" ? parsed.selected : parsed,
  );
  const omitted = sanitizeOmitted(parsed?.omitted, selected);
  const stepId =
    typeof parsed?.stepId === "string" && isStepId(parsed.stepId)
      ? parsed.stepId
      : resumeStep(selected, omitted);
  return { stepId, selected, omitted };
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
  const [omitted, setOmitted] = useState<string[]>([]);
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
  const omittedRef = useRef(omitted);
  const stepIdRef = useRef(stepId);
  const finishingRef = useRef(false);
  const finishOpenRef = useRef(false);
  const actionBusyRef = useRef(false);
  const confirmRef = useRef<{ stamp: string; at: number; promise: Promise<OfficialConfirm> } | null>(null);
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
    omittedRef.current = omitted;
  }, [omitted]);

  useEffect(() => {
    stepIdRef.current = stepId;
  }, [stepId]);

  useEffect(() => {
    const key = draftKey(nivel);
    try {
      const draft = readDraft(nivel);
      setSelected(draft.selected);
      setOmitted(draft.omitted);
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

  /** Al abrir: primero se ajusta el borrador con lo guardado y luego el servidor fija precios; un solo aviso con todo. */
  useEffect(() => {
    if (!hydrated) return;
    const original = selectedRef.current;
    const local = reconcileBuild(original);
    if (local.changed) {
      selectedRef.current = local.next;
      setSelected(local.next);
      if (local.droppedStep) setStepId(local.droppedStep);
    }
    const localNotes = local.notes.filter((note) => typeof note === "string" || note.removed);
    const stamp = JSON.stringify(piecePayload(local.next));
    if (stamp === "[]") {
      if (local.notes.length) notify(local.notes, local.type);
      return;
    }
    let cancel = false;
    void confirmOfficialBuild(nivel, local.next).then((confirmed) => {
      if (cancel) return;
      if (!confirmed || JSON.stringify(piecePayload(selectedRef.current)) !== stamp) {
        if (local.notes.length) notify(local.notes, local.type);
        return;
      }
      if (!confirmed.ok) {
        const failNote = noteFromConfirmFail(confirmed, selectedRef.current);
        if (confirmed.stepId) {
          setSelected((prev) => {
            if (!prev[confirmed.stepId!]) return prev;
            const next = { ...prev };
            delete next[confirmed.stepId!];
            return next;
          });
        }
        notify([...localNotes, failNote], "warning");
        return;
      }
      const official = selectedFromConfirmed(confirmed.pieces);
      const changes = buildChanges(original, official);
      selectedRef.current = official;
      setSelected(official);
      const notes = [...localNotes, ...changes];
      if (notes.length) {
        notify(notes, local.type === "info" ? changesLevel(changes) : local.type);
      }
    });
    return () => {
      cancel = true;
    };
  }, [hydrated, nivel]);

  useEffect(() => {
    if (!hydrated) return;
    const draft: BuilderDraft = { stepId, selected, omitted };
    try {
      localStorage.setItem(draftKey(nivel), JSON.stringify(draft));
    } catch {
      // El navegador puede rechazar el guardado. La build sigue en esta pestaña.
    }
  }, [hydrated, nivel, stepId, selected, omitted]);

  const notify = (
    message: BuilderNote | BuilderNote[],
    type: NoticeType = "info",
    retry?: () => void,
  ) => {
    const notes = (Array.isArray(message) ? message : [message])
      .map((item) => (typeof item === "string" ? item.trim() : item))
      .filter(Boolean);
    finishOpenRef.current = false;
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
      message: <BuilderNotice notes={notes} formatCurrency={formatCurrency} />,
      showActions: true,
      confirmLabel: retry ? "Reintentar" : "Entendido",
      cancelLabel: retry ? "Cerrar" : "",
      replaceCurrent: true,
      source: "pc-builder-notice",
      onClose: close,
      onConfirm: retry
        ? () => {
            close();
            retry();
          }
        : close,
    });
  };

  /** `baseline` es la build que vio el usuario; contra ella se arman los avisos de antes → ahora. */
  const reconcileBuild = (
    source: Record<string, ProductI>,
    baseline: Record<string, ProductI> = source,
  ) => {
    const next = { ...source };
    const notes: BuilderNote[] = [];
    let type: NoticeType = "info";
    let changed = false;
    let droppedStep: string | null = null;

    const drop = (id: string, note: BuilderNote | null, level: NoticeType) => {
      delete next[id];
      changed = true;
      if (level === "error" || type === "info") type = level;
      droppedStep = droppedStep ?? id;
      if (note) notes.push(note);
    };

    for (const [id, product] of Object.entries(source)) {
      if (!next[id]) continue;
      const verdict = livePieceVerdict(next[id]);
      if (!verdict.product) {
        const reason = verdict.note ? verdict.note.charAt(0).toUpperCase() + verdict.note.slice(1) : "Se quitó de la build.";
        drop(id, pieceChange(id, baseline[id] ?? product, product, reason), verdict.level);
        continue;
      }
      next[id] = verdict.product;
    }

    const kept = buildChanges(baseline, next);
    if (kept.length) {
      changed = true;
      notes.push(...kept);
      if (type === "info") type = changesLevel(kept);
    }

    let issue = firstBuildIssue(nivel, next);
    while (issue && next[issue.stepId]) {
      drop(
        issue.stepId,
        compatChange(issue.stepId, next[issue.stepId], issue.reason, "Se quitó de la build."),
        "warning",
      );
      issue = firstBuildIssue(nivel, next);
    }

    return { next, notes, type, changed, droppedStep };
  };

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
      const result = reconcileBuild(patched, current);
      setSelected(result.next);
      if (result.droppedStep) {
        setStepId(result.droppedStep);
        setDataModal((prev) =>
          prev.source === "pc-builder-finish"
            ? { ...prev, isOpen: false, children: undefined, source: undefined }
            : prev,
        );
      }
      if (result.notes.length) notify(result.notes, result.type);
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
    if (step.id === "gabinete" && selected.cooling && isLiquidCooler(selected.cooling)) {
      return declaredRadiators(selected.cooling);
    }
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
    if (loading) return;
    if (next === page) {
      if (next !== currentPage) retryCatalog();
      return;
    }
    scrollAfterPage.current = true;
    scrollBuilderCatalog();
    setPage(next);
  };

  const renderPager = (position: "top" | "bottom") => {
    if (catalogCount <= PAGE_SIZE) return null;
    const pageButton = (
      label: string,
      target: number,
      disabled: boolean,
      extra?: { current?: boolean },
    ) => (
      <button
        key={label}
        type="button"
        className={extra?.current ? styles.current : undefined}
        aria-current={extra?.current ? "page" : undefined}
        aria-busy={loading || undefined}
        disabled={disabled}
        onClick={(event) => {
          event.currentTarget.blur();
          goToPage(target);
        }}
      >
        {label}
      </button>
    );
    return (
      <nav
        className={cx(styles.pager, position === "top" && styles.pagerTop)}
        aria-label={position === "top" ? "Páginas del catálogo, arriba" : "Páginas del catálogo"}
      >
        {pageButton("Anterior", currentPage - 1, loading || currentPage <= 1)}
        {pageNumbers(currentPage, pageCount).map((number) =>
          pageButton(String(number), number, loading, { current: number === currentPage }),
        )}
        {pageButton("Siguiente", currentPage + 1, loading || currentPage >= pageCount)}
      </nav>
    );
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
      setQuery(clampSearchQuery(filterDraft.query));
      setAppliedQuery(clampSearchQuery(filterDraft.query).trim());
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
    setQuery(clampSearchQuery(view.query));
    setAppliedQuery(clampSearchQuery(view.appliedQuery));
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

  const catalogPageResetKey = [
    appliedQuery,
    marcaIds.join(","),
    sort,
    memoryType ?? "",
    cpuBrand ?? "",
    socket ?? "",
    branches.join(","),
    socketLock ?? "",
    platformLock ?? "",
    memoryLock ?? "",
    radiators.join(","),
    gpuLength ?? "",
    gpuClearance ?? "",
    minSupply ?? "",
    maxDraw ?? "",
    selected.ssd?.idProduct ?? "",
    selected.extra?.idProduct ?? "",
  ].join("|");

  useEffect(() => {
    if (restoredPageRef.current != null) {
      const pageToKeep = restoredPageRef.current;
      restoredPageRef.current = null;
      setPage(pageToKeep);
      return;
    }
    setPage(1);
  }, [catalogPageResetKey]);

  const total = Object.values(selected).reduce(
    (sum, product) =>
      sum +
      (Number(product.price) || 0) *
        Math.max(1, Math.floor(Number(product.quantity) || 1)),
    0,
  );
  const requiredSteps = BUILDER_STEPS.filter((item) => item.required);
  const omittedSet = useMemo(() => new Set(omitted), [omitted]);
  const readySteps = requiredSteps.filter(
    (item) => selected[item.id] || omittedSet.has(item.id),
  ).length;
  const buildReady = readySteps === requiredSteps.length;
  const hasProgress =
    Object.keys(selected).length > 0 ||
    omitted.length > 0 ||
    stepId !== BUILDER_STEPS[0].id;

  /** Qué pasaría al elegir esta pieza en el paso actual, sin tocar la build. */
  const clashesFor = (product: ProductI): PickPiece[] => {
    if (selectionIssue(nivel, step.id, product, {})) return [];
    const partners = (FIT_PARTNERS[step.id] ?? [])
      .filter((id) => selected[id])
      .map((id) => ({ stepId: id, product: selected[id] }));
    const direct = partners.filter((partner) =>
      selectionIssue(nivel, step.id, product, { [partner.stepId]: partner.product }),
    );
    return direct.length ? direct : partners;
  };

  const pickImpact = (product: ProductI): PickImpact => {
    const unsellable = sellableIssue(product);
    if (unsellable) return { blocked: unsellable, stock: true, clashes: [], drops: [] };
    const issue = selectionIssue(nivel, step.id, product, selected);
    if (issue) return { blocked: issue, clashes: clashesFor(product), drops: [] };

    const duplicate = Object.entries(selected).find(
      ([id, item]) =>
        id !== step.id && String(item.idProduct) === String(product.idProduct),
    );
    if (duplicate) {
      return {
        blocked: "Esa pieza ya está en otro paso de la build.",
        clashes: [{ stepId: duplicate[0], product: duplicate[1] }],
        drops: [],
      };
    }

    const others = Object.entries(selected)
      .filter(([id]) => id !== step.id)
      .map(([, item]) => item);
    const next = { ...selected, [step.id]: product };
    const drops: PickImpact["drops"] = [];
    const conflict = findDdrIncompatibility(product, others, dataCategories);
    if (conflict) {
      const reason = [
        conflict.reasons.includes("ddr")
          ? `La tarjeta madre usa ${conflict.motherboardDdr.join("/")} y la memoria es ${conflict.ramDdr.join("/")}.`
          : "",
        conflict.reasons.includes("formFactor")
          ? `La tarjeta madre usa ${conflict.motherboardForm.join("/")} y la memoria es ${conflict.ramForm.join("/")}.`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      const otherStep = Object.keys(selected).find(
        (id) => id !== step.id && selected[id] === conflict.conflictProduct,
      );
      if (conflict.candidateRole !== "motherboard" || !otherStep) {
        return {
          blocked: reason,
          clashes: otherStep ? [{ stepId: otherStep, product: selected[otherStep] }] : [],
          drops: [],
        };
      }
      drops.push({ stepId: otherStep, product: selected[otherStep], reason });
      delete next[otherStep];
    }
    let problem = firstBuildIssue(nivel, next);
    while (problem && next[problem.stepId]) {
      if (problem.stepId === step.id) {
        return { blocked: problem.reason, clashes: clashesFor(product), drops: [] };
      }
      drops.push({ stepId: problem.stepId, product: next[problem.stepId], reason: problem.reason });
      delete next[problem.stepId];
      problem = firstBuildIssue(nivel, next);
    }
    return { blocked: null, clashes: [], drops };
  };

  const pickCard = (product: ProductI, label: string, reason?: string) => ({
    label,
    step: step.label,
    name: formatProductDisplayName(product.name),
    image: productImage(product),
    reason,
  });

  const showBlocked = (product: ProductI, impact: PickImpact) => {
    const clash = impact.clashes.length > 0;
    setDataModal({
      isOpen: true,
      type: "warning",
      title: clash ? "Esta pieza no es compatible" : "No se puede elegir esta pieza",
      message: (
        <BuilderNotice
          lead={clash ? "No se puede agregar con lo que ya elegiste." : "Esta pieza no se puede agregar a tu PC."}
          pick={pickCard(product, "Quieres elegir", impact.blocked ?? undefined)}
          listLabel="Choca con:"
          notes={impact.clashes.map((item) => pieceCard(item.stepId, item.product))}
          formatCurrency={formatCurrency}
        />
      ),
      showActions: true,
      confirmLabel: "Entendido",
      cancelLabel: "",
      replaceCurrent: true,
      source: "pc-builder-notice",
      onClose: () => dismissModal(),
      onConfirm: () => dismissModal(),
    });
  };

  const dropNotes = (drops: PickImpact["drops"], tail: string) =>
    drops.map((drop) => ({
      ...compatChange(drop.stepId, drop.product, drop.reason, tail),
      cost: undefined,
    }));

  /** `acknowledged`: el usuario ya aceptó quitar las piezas que chocan. */
  const chooseProduct = (incoming: ProductI, acknowledged = false) => {
    const product = {
      ...incoming,
      quantity: Math.max(1, Math.floor(Number(incoming.quantity) || 1)),
    };
    const impact = pickImpact(product);
    if (impact.blocked) {
      notify(impact.blocked, "warning");
      return false;
    }

    const wasOmitted = omittedRef.current.includes(step.id);
    const nextSelected = { ...selected, [step.id]: product };
    impact.drops.forEach((drop) => delete nextSelected[drop.stepId]);
    if (impact.drops.length && !acknowledged) {
      notify(dropNotes(impact.drops, "Elígela de nuevo."), "warning");
    }
    setUndo(null);
    setSelected(nextSelected);
    selectedRef.current = nextSelected;
    const dropIds = new Set(impact.drops.map((drop) => drop.stepId));
    const nextOmitted = omittedRef.current.filter(
      (id) => id !== step.id && !dropIds.has(id),
    );
    omittedRef.current = nextOmitted;
    setOmitted(nextOmitted);
    const currentIndex = BUILDER_STEPS.findIndex((item) => item.id === step.id);
    const droppedStep = BUILDER_STEPS.find(
      (item) => selected[item.id] && !nextSelected[item.id],
    );
    const skipped = new Set(nextOmitted);
    const upcoming = BUILDER_STEPS.slice(currentIndex + 1).find(
      (item) => !nextSelected[item.id] && !skipped.has(item.id),
    );
    if (droppedStep) {
      setStepId(droppedStep.id);
    } else if (upcoming) {
      setStepId(upcoming.id);
    } else if (wasOmitted) {
      // Volvió a una omitida y eligió: avanzar como Omitir (wrap / siguiente por orden).
      const nextStep =
        BUILDER_STEPS.find(
          (item) =>
            item.id !== step.id &&
            !nextSelected[item.id] &&
            !skipped.has(item.id),
        ) ?? BUILDER_STEPS[Math.min(currentIndex + 1, BUILDER_STEPS.length - 1)];
      if (nextStep.id !== step.id) setStepId(nextStep.id);
    }
    return acknowledged || impact.drops.length === 0;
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

  /** Omite el paso: quita selección, lo marca omitido (cuenta para Finalizar) y avanza. */
  const skipStep = (item: (typeof BUILDER_STEPS)[number]) => {
    setUndo(null);
    const nextSelected = { ...selectedRef.current };
    delete nextSelected[item.id];
    setSelected(nextSelected);
    selectedRef.current = nextSelected;
    const nextOmitted = omittedRef.current.includes(item.id)
      ? omittedRef.current
      : [...omittedRef.current, item.id];
    setOmitted(nextOmitted);
    omittedRef.current = nextOmitted;
    const skipped = new Set(nextOmitted);
    const index = BUILDER_STEPS.findIndex((step) => step.id === item.id);
    const nextStep =
      BUILDER_STEPS.slice(index + 1).find(
        (step) => !nextSelected[step.id] && !skipped.has(step.id),
      ) ??
      BUILDER_STEPS.find(
        (step) => step.id !== item.id && !nextSelected[step.id] && !skipped.has(step.id),
      ) ??
      BUILDER_STEPS[Math.min(index + 1, BUILDER_STEPS.length - 1)];
    setStepId(nextStep.id);
    setTimelineOpen(false);
  };

  const requestProduct = (product: ProductI) => {
    const impact = pickImpact({ ...product, quantity: 1 });
    if (impact.blocked) {
      showBlocked(product, impact);
      return;
    }
    if (!impact.drops.length) {
      openPick(product, false);
      return;
    }
    const count = impact.drops.length;
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Esta pieza cambia tu armado",
      message: (
        <BuilderNotice
          lead="Esta pieza no es compatible con algo que ya elegiste."
          pick={pickCard(product, "Vas a elegir")}
          listLabel={count === 1 ? "Se quitará de tu PC:" : `Se quitarán ${count} piezas de tu PC:`}
          notes={dropNotes(impact.drops, "")}
          formatCurrency={formatCurrency}
        />
      ),
      showActions: true,
      confirmLabel: "Elegir y quitar",
      cancelLabel: "Cancelar",
      replaceCurrent: true,
      source: "pc-builder-pick-confirm",
      onClose: () => dismissModal(),
      onConfirm: () => {
        dismissModal();
        openPick(product, true);
      },
    });
  };

  const openPick = (product: ProductI, acknowledged: boolean) => {
    if (!needsBranchSelector(product)) {
      chooseProduct({ ...product, quantity: 1 }, acknowledged);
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
            const placed = chooseProduct({ ...picked, storeId, quantity: safeQty }, acknowledged);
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
    finishOpenRef.current = false;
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
    const skipped = new Set(omittedRef.current);
    const missing = BUILDER_STEPS.filter(
      (item) => item.required && !current[item.id] && !skipped.has(item.id),
    );
    if (missing.length) {
      showFinishBlock({
        stepId: missing[0].id,
        message: `Faltan piezas obligatorias: ${joinLabels(missing.map((item) => item.label))}. Elige cada una u omítela para poder finalizar.`,
        confirmLabel: `Elegir ${missing[0].label}`,
      });
      return null;
    }
    const pieces = BUILDER_STEPS.map((item) => current[item.id]).filter(
      (item): item is ProductI => Boolean(item),
    );
    if (!pieces.length) {
      showFinishBlock({
        stepId: BUILDER_STEPS[0].id,
        message: "Agrega al menos una pieza a tu PC para poder finalizar.",
        confirmLabel: `Elegir ${BUILDER_STEPS[0].label}`,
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
    return pieces;
  };

  /** Reutiliza la confirmación lanzada al abrir "Finalizar" si la build no cambió desde entonces. */
  const confirmBuild = () => {
    const stamp = JSON.stringify(piecePayload(selectedRef.current));
    const cached = confirmRef.current;
    if (cached && cached.stamp === stamp && Date.now() - cached.at < 20_000) return cached.promise;
    const promise = confirmOfficialBuild(nivel, selectedRef.current);
    const entry = { stamp, at: Date.now(), promise };
    confirmRef.current = entry;
    void promise.then((result) => {
      if (!result && confirmRef.current === entry) confirmRef.current = null;
    });
    return promise;
  };

  /** Build oficial lista para usar, o `null` si hubo que avisar algo (error o cambios de precio/stock). */
  const officialBuild = async (retry?: () => void): Promise<Record<string, ProductI> | null> => {
    const confirmed = await confirmBuild();
    if (!confirmed) {
      notify("No se pudo confirmar los precios y el stock de tu PC. Revisa tu conexión e intenta de nuevo.", "error", retry);
      return null;
    }
    if (!confirmed.ok) {
      notify(noteFromConfirmFail(confirmed, selectedRef.current), "warning");
      return null;
    }
    const official = selectedFromConfirmed(confirmed.pieces);
    const changes = buildChanges(selectedRef.current, official);
    selectedRef.current = official;
    setSelected(official);
    if (changes.length) {
      notify(changes, changesLevel(changes));
      return null;
    }
    return official;
  };

  const officialList = (official: Record<string, ProductI>) =>
    BUILDER_STEPS.map((step) => official[step.id]).filter((item): item is ProductI => Boolean(item));

  const addBuildToCart = async () => {
    if (finishingRef.current) return false;
    const pieces = currentPieces();
    if (!pieces) return false;
    finishingRef.current = true;
    setFinishing(true);
    try {
      const confirmed = await officialBuild(() => void finishActions.current.add());
      if (!confirmed) return false;
      const official = officialList(confirmed);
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

  const quoteBuild = async () => {
    if (!currentPieces()) return;
    actionBusyRef.current = true;
    try {
      const official = await officialBuild(() => void finishActions.current.quote());
      if (!official) return;
      dismissModal();
      startQuote(officialList(official));
    } finally {
      actionBusyRef.current = false;
    }
  };

  const addFromFinish = async () => {
    actionBusyRef.current = true;
    try {
      return await addBuildToCart();
    } finally {
      actionBusyRef.current = false;
    }
  };

  const finishActions = useRef({ add: addFromFinish, quote: quoteBuild });
  finishActions.current = { add: addFromFinish, quote: quoteBuild };

  /** Si la confirmación anticipada trae cambios mientras el usuario lee "Finalizar", se avisan de una vez. */
  const prefetchConfirm = () => {
    const stamp = JSON.stringify(piecePayload(selectedRef.current));
    void confirmBuild().then((confirmed) => {
      if (!finishOpenRef.current || actionBusyRef.current) return;
      if (JSON.stringify(piecePayload(selectedRef.current)) !== stamp) return;
      if (!confirmed) return;
      if (confirmed.ok && !buildChanges(selectedRef.current, selectedFromConfirmed(confirmed.pieces)).length) {
        return;
      }
      void officialBuild();
    });
  };

  const openFinish = () => {
    if (!currentPieces()) return;

    finishOpenRef.current = true;
    prefetchConfirm();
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
          onQuote={() => finishActions.current.quote()}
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
          omitted: [...omitted],
          expiresAt: Date.now() + UNDO_MS,
        };
        setSelected({});
        setOmitted([]);
        setStepId(BUILDER_STEPS[0].id);
        forgetViewsRef.current = true;
        clearBuilderStepViews(nivel);
        resetStepFilters();
        setUndo(snapshot);
        setUndoLeft(UNDO_MS);
        setTimelineOpen(false);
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
    setOmitted(undo.omitted ?? []);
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
              const skipped = omittedSet.has(item.id);
              const isLast = index === BUILDER_STEPS.length - 1;
              const pickedQty = picked ? qtyLabel(picked) : "";
              const detail = picked
                ? [pickedQty, productLabel(picked), chosenBranch(picked)]
                    .filter(Boolean)
                    .join(" · ")
                : skipped
                  ? "Omitido"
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
                      skipped && !picked && styles.skipped,
                    )}
                    onClick={() => {
                      setStepId(item.id);
                      setTimelineOpen(false);
                    }}
                  >
                    <span className={styles.rail}>
                      <span className={styles.marker}>
                        {picked ? (
                          <MdCheck size={16} aria-hidden />
                        ) : skipped ? (
                          <MdClose size={16} aria-hidden />
                        ) : (
                          index + 1
                        )}
                      </span>
                      {isLast ? null : <span className={styles.line} />}
                    </span>
                    <span className={styles.stepCard}>
                      <span className={styles.stepTop}>
                        <strong>{item.label}</strong>
                        <em>
                          {picked
                            ? pickedQty
                              ? `Listo · ${pickedQty}`
                              : "Listo"
                            : skipped
                              ? "Omitido"
                              : item.required
                                ? "Obligatorio"
                                : "Opcional"}
                        </em>
                      </span>
                      <span className={styles.stepDetail}>{detail}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={cx(styles.omitStep, skipped && styles.omitStepDone)}
                    aria-label={
                      skipped
                        ? `${item.label} ya omitido, ir al siguiente`
                        : `Omitir ${item.label}`
                    }
                    onClick={() => skipStep(item)}
                  >
                    {skipped ? "Siguiente" : "Omitir"}
                  </button>
                  {picked && !item.required ? (
                    <button
                      type="button"
                      className={styles.unpick}
                      aria-label={`Quitar ${formatProductDisplayName(picked.name)} de ${item.label}`}
                      onClick={() => clearOptional(item)}
                    >
                      <MdClose size={16} aria-hidden />
                      Quitar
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
            className={cx(styles.finish, buildReady && styles.finishReady)}
            onClick={openFinish}
            disabled={finishing || quoting}
            aria-busy={finishing || quoting}
          >
            {finishing ? (
              <BusyLabel label="Agregando..." />
            ) : quoting ? (
              <BusyLabel label="Generando..." />
            ) : buildReady ? (
              "Finalizar · Carrito o cotización"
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
                        maxLength={SEARCH_QUERY_MAX_LENGTH}
                        onChange={(event) => {
                          const value = clampSearchQuery(event.target.value);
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

  const undoToast =
    undo && hydrated
      ? createPortal(
          <div className={styles.undo} id="pc-builder-undo" role="status">
            <p>Se borró el progreso de esta PC.</p>
            <button type="button" onClick={restoreProgress}>
              Deshacer · {Math.max(1, Math.ceil(undoLeft / 1000))}s
            </button>
            <span className={styles.undoMeter} aria-hidden>
              <span style={{ width: `${Math.max(0, (undoLeft / UNDO_MS) * 100)}%` }} />
            </span>
          </div>,
          document.body,
        )
      : null;

  return (
    <section className={className ?? styles.root}>
      {undoToast}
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
          <button
            type="button"
            className={buildReady ? styles.finishReady : undefined}
            onClick={openFinish}
            disabled={finishing || quoting}
            aria-busy={finishing || quoting}
          >
            {finishing ? (
              <BusyLabel label="Agregando..." />
            ) : quoting ? (
              <BusyLabel label="Generando..." />
            ) : buildReady ? (
              "Finalizar · Carrito o cotización"
            ) : (
              "Finalizar"
            )}
          </button>
        </div>
      </header>

      <div className={styles.body}>
      <div className={styles.catalog}>
        <div className={styles.toolbar} id="pc-builder-catalog">
          <div className={styles.toolbarHead}>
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
          </div>
          <div className={styles.searchRow}>
            <div className={styles.search}>
              <input
                value={query}
                maxLength={SEARCH_QUERY_MAX_LENGTH}
                onChange={(event) => {
                  const value = clampSearchQuery(event.target.value);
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
          <div className={styles.edgeRow}>
            <button
              type="button"
              className={hasActiveFilters ? styles.edgeOn : undefined}
              aria-expanded={filtersOpen}
              aria-label={hasActiveFilters ? "Filtros, filtros activos" : "Filtros"}
              onClick={openFilters}
            >
              <MdFilterList size={16} aria-hidden />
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
          <button
            type="button"
            className={styles.omitSticky}
            onClick={() => skipStep(step)}
            aria-label={
              omittedSet.has(step.id)
                ? `${step.label} ya omitido, ir al siguiente`
                : `Omitir ${step.label}`
            }
          >
            {omittedSet.has(step.id) ? `Omitido · Siguiente (${step.label})` : `Omitir ${step.label}`}
          </button>
        </div>
        <div className={styles.filterBar} id="pc-builder-filterbar">
          <div className={styles.filterBarRow}>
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
              <MdArrowDropDown size={18} aria-hidden />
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
              <MdFilterList size={16} aria-hidden />
              <span>Filtrar</span>
              {hasActiveFilters ? <span className={styles.filterDot} aria-hidden /> : null}
            </button>
          </div>
          <button
            type="button"
            className={styles.omitSticky}
            onClick={() => skipStep(step)}
            aria-label={
              omittedSet.has(step.id)
                ? `${step.label} ya omitido, ir al siguiente`
                : `Omitir ${step.label}`
            }
          >
            {omittedSet.has(step.id) ? `Omitido · Siguiente (${step.label})` : `Omitir ${step.label}`}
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
        {catalogError && !loading && pageItems.length > 0 ? (
          <div className={styles.catalogAlert} role="alert">
            <span>
              {page !== currentPage
                ? `No se pudo cargar la página ${page}. Sigues viendo la página ${currentPage}.`
                : "No se pudo actualizar el catálogo. Sigues viendo la última lista cargada."}
            </span>
            <button type="button" onClick={retryCatalog}>
              Reintentar
            </button>
          </div>
        ) : null}
        {renderPager("top")}
        <div className={styles.grid} id="pc-builder-grid" aria-busy={loading}>
          {loading ? (
            Array.from({ length: PAGE_SIZE }, (_, index) => (
              <div key={index} className={cx(styles.card, styles.skeleton)} aria-hidden>
                <span className={styles.skeletonMedia} />
                <span className={styles.skeletonLine} />
                <span className={cx(styles.skeletonLine, styles.skeletonShort)} />
                <span className={styles.skeletonPrice} />
              </div>
            ))
          ) : catalogError && pageItems.length === 0 ? (
            <div className={styles.empty} role="alert">
              <p>No se pudo cargar el catálogo.</p>
              <button type="button" className={styles.retry} onClick={retryCatalog}>
                Reintentar
              </button>
            </div>
          ) : catalogCount === 0 ? (
            <p className={styles.emptyNotice} role="status">
              <MdInbox size={52} aria-hidden />
              <span>
                {hasActiveFilters || appliedQuery.trim()
                  ? "Ningún producto coincide con los filtros en esta categoría."
                  : `No hay productos de ${step.label} en el catálogo para este nivel.`}
              </span>
              {!hasActiveFilters && !appliedQuery.trim() ? (
                <button
                  type="button"
                  className={styles.omitEmpty}
                  onClick={() => skipStep(step)}
                >
                  Omitir {step.label}
                </button>
              ) : null}
            </p>
          ) : (
            pageItems.map((product) => {
              const active =
                String(selected[step.id]?.idProduct) === String(product.idProduct);
              const selectedPiece = active ? selected[step.id] : undefined;
              const selectedQtyLabel = selectedPiece ? qtyLabel(selectedPiece) : "";
              const fit = active ? null : pickImpact({ ...product, quantity: 1 });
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
                  className={cx(styles.card, active && styles.selected, fit?.blocked && styles.cardBlocked)}
                >
                  <button
                    type="button"
                    className={styles.cardMedia}
                    onClick={() => requestProduct(product)}
                  >
                    {active ? (
                      <span className={styles.picked}>
                        {selectedQtyLabel
                          ? `Elegido · ${selectedQtyLabel}`
                          : "Elegido"}
                      </span>
                    ) : null}
                    {fit?.blocked ? (
                      <span
                        className={cx(styles.fitTag, fit.stock ? styles.fitStock : styles.fitBad)}
                        title={fit.blocked}
                      >
                        <MdBlock size={14} aria-hidden />
                        {fit.stock ? "Sin stock" : "No compatible"}
                      </span>
                    ) : fit?.drops.length ? (
                      <span
                        className={cx(styles.fitTag, styles.fitWarn)}
                        title={fit.drops.map((drop) => `${stepLabel(drop.stepId)}: ${drop.reason}`).join("\n")}
                      >
                        <MdSwapHoriz size={14} aria-hidden />
                        Quita {joinLabels(fit.drops.map((drop) => stepLabel(drop.stepId)))}
                      </span>
                    ) : null}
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
                      aria-label={`Quitar ${formatProductDisplayName(product.name)} de ${step.label}`}
                      onClick={() => clearOptional(step)}
                    >
                      <MdClose size={16} aria-hidden />
                      Quitar selección
                    </button>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
        {renderPager("bottom")}
        <div className={styles.bottomBar}>
          <small>Costo de tu PC</small>
          <strong>{formatCurrency(total)}</strong>
          <button
            type="button"
            className={buildReady ? styles.finishReady : undefined}
            onClick={openFinish}
            disabled={finishing || quoting}
            aria-busy={finishing || quoting}
          >
            {finishing ? (
              <BusyLabel label="Agregando..." />
            ) : quoting ? (
              <BusyLabel label="Generando..." />
            ) : buildReady ? (
              "Finalizar · Carrito o cotización"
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
