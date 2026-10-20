"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MdAutorenew } from "react-icons/md";
import ProductI from "@/app/interfaces/products/product.interface";
import useAddToCart from "@/app/hooks/useAddToCart";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import BuilderFinishModal from "../BuilderFinishModal";
import BuilderWarehouseModal from "../BuilderWarehouseModal";
import { setBuilderAssembly } from "../builderAssembly";
import useBuilderQuote from "../useBuilderQuote";
import { needsBranchSelector } from "@/app/utils/branchSelectorModal";
import { resolveProductBranchLabel } from "@/app/utils/branchDisplay";
import { subscribeCatalogLiveSync } from "@/app/utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdate } from "@/app/utils/catalogLiveSync.utils";
import { findDdrIncompatibility } from "@/app/utils/componentCompatibility";
import { formatProductDisplayName } from "@/app/utils/productDisplayName";
import {
  BRANCH_STOCK_FILTER_OPTIONS,
  BranchStockFilterId,
} from "@/app/utils/branchStockFilters";
import { type ProcessorBrand } from "@/app/utils/motherboardFilters";
import { useBuilderStepCatalog } from "../builderCatalog";
import { declaredGpuClearance, declaredGpuLength, declaredRadiators, firstBuildIssue, livePieceVerdict, selectionIssue } from "../builderFit";
import { BUILDER_STEPS } from "../builderSteps";
import {
  detectEntrySocket,
  entryRamPlatform,
} from "../entryLevelRules";
import styles from "./pc-build.module.css";

type Props = {
  nivel: string;
  title: string;
  image: string;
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

const PAGE_SIZE = 12;
const UNDO_MS = 8000;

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
    selected[step.id] = { ...piece, idProduct: productId, quantity };
  });
  return selected;
}

function resumeStep(selected: Record<string, ProductI>) {
  return (
    BUILDER_STEPS.find((step) => !selected[step.id])?.id ?? BUILDER_STEPS[0].id
  );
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

export default function PcBuilder({ nivel, title, image, className }: Props) {
  const { dataCategories, setDataModal, setDataNotification } = useTheContext();
  const { formatCurrency, onRouterLink } = useService();
  const { addToCart } = useAddToCart();
  const { startQuote, quoting } = useBuilderQuote();
  const [stepId, setStepId] = useState(BUILDER_STEPS[0].id);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [marcaIds, setMarcaIds] = useState<number[]>([]);
  const [sort, setSort] = useState<"" | "1" | "2">("");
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
  const selectedRef = useRef(selected);
  const stepIdRef = useRef(stepId);
  const finishingRef = useRef(false);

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
      setStepId(draft.stepId);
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
    const draft: BuilderDraft = { stepId, selected };
    try {
      localStorage.setItem(draftKey(nivel), JSON.stringify(draft));
    } catch {
      // El navegador puede rechazar el guardado. La build sigue en esta pestaña.
    }
  }, [hydrated, nivel, stepId, selected]);

  const notify = (message: string, type: NoticeType = "info") => {
    setDataNotification({
      open: true,
      type,
      message,
      handleClose: () =>
        setDataNotification((prev) => ({
          ...prev,
          open: false,
        })),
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
    if (result.notes.length) notify(result.notes.join(" "), result.type);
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
        if (result.notes.length) notify(result.notes.join(" "), result.type);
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
      if (notes.length) notify(notes.join(" "), priceNotes.length && result.type === "info" ? "info" : result.type);
    });
  }, [formatCurrency, nivel, setDataNotification]);

  const step = BUILDER_STEPS.find((item) => item.id === stepId) ?? BUILDER_STEPS[0];
  const isEntry = nivel === "entrada";
  const showSocket = step.id === "procesador" || step.id === "madre";
  const showCpuBrand = step.id === "madre";
  const showMemory = step.id === "ram";
  const socketLock = useMemo(() => {
    if (step.id !== "procesador" && step.id !== "madre") return null;
    const other = step.id === "procesador" ? selected.madre : selected.procesador;
    return other ? detectEntrySocket(other) : null;
  }, [step.id, selected.madre, selected.procesador]);
  const memoryLock = useMemo(() => {
    if (step.id !== "ram") return null;
    return entryRamPlatform(selected);
  }, [step.id, selected]);
  const radiators = useMemo(() => {
    if (step.id === "cooling" && selected.gabinete) return declaredRadiators(selected.gabinete);
    if (step.id === "gabinete" && selected.cooling) return declaredRadiators(selected.cooling);
    return [];
  }, [step.id, selected.cooling, selected.gabinete]);
  const gpuLength =
    step.id === "gabinete" && selected.gpu ? declaredGpuLength(selected.gpu) : null;
  const gpuClearance =
    step.id === "gpu" && selected.gabinete ? declaredGpuClearance(selected.gabinete) : null;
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
    query: debouncedQuery,
    marcaIds,
    sort,
    branches,
    memoryType,
    cpuBrand,
    socket,
    socketLock,
    memoryLock,
    radiators,
    gpuLength,
    gpuClearance,
    excludeId:
      step.id === "extra" && selected.ssd
        ? String(selected.ssd.idProduct)
        : step.id === "ssd" && selected.extra
          ? String(selected.extra.idProduct)
          : null,
  });
  const currentPage = responsePage || page;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  const resetStepFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setMarcaIds([]);
    setSort("");
    setBranches([]);
    setMemoryType(null);
    setCpuBrand(null);
    setSocket(null);
    setPage(1);
  };

  useEffect(() => {
    setPage(1);
  }, [stepId, debouncedQuery, marcaIds, sort, memoryType, cpuBrand, socket, branches, socketLock, memoryLock, radiators, gpuLength, gpuClearance, selected.ssd, selected.extra]);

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
    const conflict = findDdrIncompatibility(product, others, dataCategories);
    if (conflict) {
      notify(conflict.message, "warning");
      return;
    }

    const nextSelected = { ...selected, [step.id]: product };
    const dropped: string[] = [];
    let problem = firstBuildIssue(nivel, nextSelected);
    if (problem?.stepId === step.id) {
      notify(problem.message, "warning");
      return;
    }
    while (problem && problem.stepId !== step.id && nextSelected[problem.stepId]) {
      delete nextSelected[problem.stepId];
      dropped.push(`${problem.message} Elígela de nuevo.`);
      problem = firstBuildIssue(nivel, nextSelected);
    }
    if (dropped.length) notify(dropped.join(" "), "warning");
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
      resetStepFilters();
    } else if (upcoming) {
      setStepId(upcoming.id);
      resetStepFilters();
    }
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
            chooseProduct({ ...picked, storeId, quantity: safeQty });
            dismiss();
          }}
        />
      ),
      onClose: dismiss,
      onConfirm: dismiss,
    });
  };

  const dismissModal = () =>
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      children: undefined,
      source: undefined,
    }));

  const currentPieces = () => {
    const current = selectedRef.current;
    const missing = BUILDER_STEPS.filter((item) => item.required && !current[item.id]);
    if (missing.length) {
      notify(
        `Falta elegir: ${missing.map((item) => item.label).join(", ")}`,
        "warning",
      );
      setStepId(missing[0].id);
      dismissModal();
      return null;
    }
    const broken = firstBuildIssue(nivel, current);
    if (broken) {
      notify(broken.message, "warning");
      setStepId(broken.stepId);
      dismissModal();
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
    dismissModal();
    setFinishing(true);
    const notes: string[] = [];
    try {
      for (const product of pieces) {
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
        const previous = result.data?.previousQuantity ?? 0;
        const inCart = result.data?.quantity ?? requested;
        const added = result.data?.quantityAdded ?? Math.max(0, inCart - previous);
        const name = productLabel(product);
        if (previous > 0 && added > 0) {
          notes.push(
            `${name}: se sumó ${added} a las ${previous} de esa bodega. Ahora hay ${inCart} y el subtotal usa ese total.`,
          );
        } else if (added <= 0) {
          notes.push(`${name}: ya estaba en el máximo de esa bodega (${inCart}).`);
        } else if (inCart < requested) {
          notes.push(`${name}: se agregaron ${inCart}. Esa bodega no tiene más stock.`);
        } else {
          notes.push(`${name}: ${inCart} en el carrito.`);
        }
      }
      notify(notes.join(" "), "success");
      return true;
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  };

  const finishActions = useRef({
    add: addBuildToCart,
    quote: () => {
      const pieces = currentPieces();
      if (!pieces) return;
      dismissModal();
      startQuote(pieces);
    },
    buy: (assembled: boolean) => {
      void addBuildToCart().then((ok) => {
        if (!ok) return;
        setBuilderAssembly(assembled);
        onRouterLink("/confirma-productos");
      });
    },
  });
  finishActions.current = {
    add: addBuildToCart,
    quote: () => {
      const pieces = currentPieces();
      if (!pieces) return;
      dismissModal();
      startQuote(pieces);
    },
    buy: (assembled: boolean) => {
      void addBuildToCart().then((ok) => {
        if (!ok) return;
        setBuilderAssembly(assembled);
        onRouterLink("/confirma-productos");
      });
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
          busy={finishing || quoting}
          onCart={() => {
            void finishActions.current.add();
          }}
          onQuote={() => {
            finishActions.current.quote();
          }}
          onBuyParts={() => {
            finishActions.current.buy(false);
          }}
          onBuyAssembled={() => {
            finishActions.current.buy(true);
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
    if (!timelineOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTimelineOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [timelineOpen]);

  const restoreProgress = () => {
    if (!undo || undo.expiresAt <= Date.now()) return;
    setSelected(undo.selected);
    setStepId(undo.stepId);
    setUndo(null);
  };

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
        <img src={image} alt={title} />
        <div className={styles.stageCopy}>
          <p>Arma tu PC</p>
          <h1>{title}</h1>
          <span>
            {readySteps} de {requiredSteps.length} piezas obligatorias
          </span>
          <Link href="/arma-tu-pc-gamer">Cambiar nivel</Link>
        </div>
        <div className={styles.stageTotal}>
          <small>Total de la build</small>
          <strong>{formatCurrency(total)}</strong>
          <button type="button" onClick={openFinish} disabled={finishing || quoting}>
            {finishing || quoting ? <BusyLabel label="Un momento..." /> : "Finalizar"}
          </button>
        </div>
      </header>

      <div className={styles.body}>
      <div className={styles.catalog}>
        <div className={styles.toolbar}>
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
          <div className={styles.search}>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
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
                  setDebouncedQuery("");
                  setPage(1);
                }}
              >
                X
              </button>
            ) : null}
          </div>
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
          <label className={sort ? styles.on : undefined}>
            Precio
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as "" | "1" | "2")}
            >
              <option value="">Sin orden</option>
              <option value="1">Mayor precio</option>
              <option value="2">Menor precio</option>
            </select>
          </label>
          {showCpuBrand && cpuBrands.length > 0 && (
            <label className={cpuBrand ? styles.on : undefined}>
              Marca del procesador
              <select
                value={cpuBrand ?? ""}
                onChange={(event) =>
                  setCpuBrand((event.target.value || null) as ProcessorBrand | null)
                }
              >
                <option value="">Todas</option>
                {cpuBrands.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
            </label>
          )}
          {showSocket && sockets.length > 0 && (
            <label className={socket ? styles.on : undefined}>
              Socket
              <select
                value={socket ?? ""}
                onChange={(event) => setSocket(event.target.value || null)}
              >
                <option value="">Todos</option>
                {sockets.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          )}
          {showMemory && memoryTypes.length > 0 && (
            <label className={memoryType ? styles.on : undefined}>
              Tipo de memoria
              <select
                value={memoryType ?? ""}
                onChange={(event) => setMemoryType(event.target.value || null)}
              >
                <option value="">Todos</option>
                {memoryTypes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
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
            : "Precios y stock del catálogo, en tiempo real."}
        </p>
        <div className={styles.grid}>
          {loading ? (
            <div className={styles.loading} role="status">
              <MdAutorenew className={styles.spin} size={46} aria-hidden />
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
            <p className={styles.empty}>
              No hay productos con stock en {step.label}.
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
                </article>
              );
            })
          )}
        </div>
        {catalogCount > PAGE_SIZE ? (
          <nav className={styles.pager} aria-label="Páginas del catálogo">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Anterior
            </button>
            {pageNumbers(currentPage, pageCount).map((number) => (
              <button
                key={number}
                type="button"
                className={number === currentPage ? styles.current : undefined}
                aria-current={number === currentPage ? "page" : undefined}
                onClick={() => setPage(number)}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage >= pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Siguiente
            </button>
          </nav>
        ) : null}
      </div>

      <button
        type="button"
        className={cx(styles.timelineToggle, timelineOpen && styles.timelineToggleHidden)}
        aria-expanded={timelineOpen}
        aria-controls="pc-builder-timeline"
        onClick={() => setTimelineOpen(true)}
      >
        <span>Tu PC</span>
        <strong>
          {readySteps}/{requiredSteps.length}
        </strong>
      </button>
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
          <button type="button" onClick={() => setTimelineOpen(false)}>
            Cerrar
          </button>
        </div>
        <div className={styles.timelineScroll}>
        <ol className={styles.steps}>
          {BUILDER_STEPS.map((item, index) => {
            const picked = selected[item.id];
            const isLast = index === BUILDER_STEPS.length - 1;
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
                    resetStepFilters();
                    setTimelineOpen(false);
                  }}
                >
                  <span className={styles.rail}>
                    <span className={styles.dot} />
                    {isLast ? null : <span className={styles.line} />}
                  </span>
                  <span className={styles.stepCopy}>
                    <strong>{item.label}</strong>
                    <span>
                      {picked
                        ? [productLabel(picked), chosenBranch(picked)]
                            .filter(Boolean)
                            .join(" · ")
                        : item.required
                          ? "Elige uno"
                          : "Opcional"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className={styles.finish}
          onClick={openFinish}
          disabled={finishing || quoting}
        >
          {finishing || quoting ? <BusyLabel label="Un momento..." /> : "Finalizar"}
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
      </div>
    </section>
  );
}
