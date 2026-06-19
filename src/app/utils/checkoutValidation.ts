import ProductI from "../interfaces/products/product.interface";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import {
  CHECKOUT_STORAGE_KEYS,
  resetCheckoutProgressLocal,
  safeParseJson,
  syncCheckoutProductsSnapshot,
} from "./checkoutStorage";
import { DataPurchaseEntry } from "./checkoutPurchase";

export type CheckoutProductGroup = {
  groupKey: string;
  storeId: string;
  providerId: number;
  products: ProductI[];
  label: string;
};

export type DeliveryValidationIssue = {
  groupKey: string;
  label: string;
  code:
    | "missing_group"
    | "missing_method"
    | "missing_address"
    | "stale_group";
  message: string;
};

const PROVIDER_LABELS: Record<number, string> = {
  1: "PCInBOX",
  2: "TechSmart",
  3: "Dicotech",
};

export function buildCheckoutGroupKey(product: {
  storeId?: string | number | null;
  providerId?: string | number | null;
}): string {
  return `${product.storeId ?? "null"}-${product.providerId}`;
}

export function buildGroupLabel(group: {
  providerId: number;
  storeId: string;
  products: ProductI[];
}): string {
  const provider =
    PROVIDER_LABELS[group.providerId] || `Proveedor ${group.providerId}`;
  const storeLabel =
    group.storeId && group.storeId !== "null"
      ? `sucursal ${group.storeId}`
      : "sin sucursal asignada";
  const sampleName = group.products[0]?.name || "productos";
  return `${sampleName} (${provider}, ${storeLabel})`;
}

export function groupProductsForDelivery(
  products: ProductI[] | null | undefined,
): CheckoutProductGroup[] {
  const map: Record<string, CheckoutProductGroup> = {};

  for (const product of products || []) {
    if (!product || Number(product.stock) === 0) continue;

    const groupKey = buildCheckoutGroupKey(product);
    if (!map[groupKey]) {
      map[groupKey] = {
        groupKey,
        storeId: String(product.storeId ?? "null"),
        providerId: Number(product.providerId),
        products: [],
        label: "",
      };
    }
    map[groupKey].products.push(product);
  }

  return Object.values(map).map((group) => ({
    ...group,
    label: buildGroupLabel(group),
  }));
}

export function getDataPurchaseFromStorage(): Record<string, DataPurchaseEntry> {
  if (typeof window === "undefined") return {};
  const parsed = safeParseJson<{ dataPurchase?: Record<string, DataPurchaseEntry> }>(
    localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2),
    {},
  );
  return parsed.dataPurchase || {};
}

export function validateDeliveryConfiguration(
  products: ProductI[] | null | undefined,
  dataPurchase: Record<string, DataPurchaseEntry | unknown> | undefined,
): {
  valid: boolean;
  groups: CheckoutProductGroup[];
  issues: DeliveryValidationIssue[];
} {
  const groups = groupProductsForDelivery(products);
  const issues: DeliveryValidationIssue[] = [];
  const purchase = (dataPurchase || {}) as Record<string, DataPurchaseEntry>;

  if (groups.length === 0) {
    return { valid: false, groups, issues: [{ groupKey: "", label: "", code: "missing_group", message: "No hay productos para configurar entrega." }] };
  }

  for (const group of groups) {
    const entry = purchase[group.groupKey];

    if (!entry?.shipping_method) {
      issues.push({
        groupKey: group.groupKey,
        label: group.label,
        code: "missing_method",
        message: `Debes elegir método de entrega para: ${group.label}`,
      });
      continue;
    }

    const method = String(entry.shipping_method);
    const needsAddress = ["envioLeon", "paqueteexpress", "estafeta"].includes(
      method,
    );

    if (needsAddress && !entry.idAddress) {
      issues.push({
        groupKey: group.groupKey,
        label: group.label,
        code: "missing_address",
        message: `Debes seleccionar dirección de entrega para: ${group.label}`,
      });
    }
  }

  const requiredKeys = new Set(groups.map((g) => g.groupKey));
  for (const staleKey of Object.keys(purchase)) {
    if (!requiredKeys.has(staleKey)) {
      issues.push({
        groupKey: staleKey,
        label: staleKey,
        code: "stale_group",
        message:
          "Tu carrito cambió y hay opciones de entrega que ya no aplican. Configúralas de nuevo.",
      });
    }
  }

  return { valid: issues.length === 0, groups, issues };
}

export type ProductSnapshot = {
  id: number;
  quantity: number;
  storeId: number | null;
  providerId: number | null;
};

export function normalizeProductsSnapshot(
  products: ProductI[] | null | undefined,
): ProductSnapshot[] {
  return (products || []).map((p) => ({
    id: Number(p.idProduct),
    quantity: Number(p.quantity),
    storeId:
      p.storeId === null ||
      p.storeId === undefined ||
      String(p.storeId) === "null"
        ? null
        : Number(p.storeId),
    providerId:
      p.providerId === null || p.providerId === undefined
        ? null
        : Number(p.providerId),
  }));
}

function snapshotKey(p: ProductSnapshot): string {
  return `${p.id}-${p.storeId ?? "null"}`;
}

export function detectCartSnapshotChanges(
  snapshot: ProductSnapshot[] | null | undefined,
  current: ProductSnapshot[],
): boolean {
  if (!snapshot?.length) return current.length > 0;

  const snapMap = new Map(snapshot.map((p) => [snapshotKey(p), p]));
  const currentKeys = new Set(current.map((p) => snapshotKey(p)));

  if (snapshot.some((sp) => !currentKeys.has(snapshotKey(sp)))) {
    return true;
  }

  return current.some((cp) => {
    const prev = snapMap.get(snapshotKey(cp));
    if (!prev) return true;
    return prev.quantity !== cp.quantity;
  });
}

export function detectNewDeliveryGroups(
  snapshot: ProductSnapshot[] | null | undefined,
  current: ProductSnapshot[],
): boolean {
  const snapGroups = new Set(
    (snapshot || []).map(
      (p) => `${p.storeId ?? "null"}-${p.providerId ?? "null"}`,
    ),
  );
  const currentGroups = new Set(
    current.map(
      (p) => `${p.storeId ?? "null"}-${p.providerId ?? "null"}`,
    ),
  );

  if (snapGroups.size !== currentGroups.size) return true;

  for (const key of currentGroups) {
    if (!snapGroups.has(key)) return true;
  }

  for (const key of snapGroups) {
    if (!currentGroups.has(key)) return true;
  }

  return false;
}

/** Cualquier cambio que exija revisar entrega (proveedor/sucursal/producto/cantidad). */
export function hasDeliveryRelevantCartChange(
  snapshot: ProductSnapshot[] | null | undefined,
  current: ProductSnapshot[],
): boolean {
  return (
    detectCartSnapshotChanges(snapshot, current) ||
    detectNewDeliveryGroups(snapshot, current)
  );
}

export function invalidateDeliveryAfterCartChange(
  products: ProductI[],
): void {
  if (typeof window === "undefined") return;

  resetCheckoutProgressLocal();
  localStorage.setItem(
    CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,
    String(CheckoutStep.OPCIONES_ENTREGA),
  );
  syncCheckoutProductsSnapshot(
    products.map((p) => ({
      idProduct: p.idProduct,
      quantity: Number(p.quantity),
      storeId: p.storeId,
    })),
  );
}

export function getCheckoutStepFromStorage(): CheckoutStep {
  if (typeof window === "undefined") return CheckoutStep.CONFIRMAR_PRODUCTOS;
  const step = Number(localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP));
  return Number.isFinite(step) ? (step as CheckoutStep) : CheckoutStep.CONFIRMAR_PRODUCTOS;
}

export function isActiveCheckoutBeyondDelivery(): boolean {
  const step = getCheckoutStepFromStorage();
  return step > CheckoutStep.OPCIONES_ENTREGA;
}
