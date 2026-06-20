import ProductI from "../interfaces/products/product.interface";
import {
  CHECKOUT_STORAGE_KEYS,
  resetCheckoutProgressLocal,
  safeParseJson,
  safeSetJson,
  syncCheckoutProductsSnapshot,
} from "./checkoutStorage";
import {
  parseBuyNowRef,
  sanitizeProgressPay2,
  toApiDataPurchase,
  toBuyNowRef,
  toCartLineRefs,
  sanitizeDataPurchase,
  type StoredProgressPay2,
} from "./checkoutSanitize";
import { DataPurchaseEntry } from "./checkoutPurchase";

/** Obtiene dataPurchase saneado desde localStorage (sin montos confiables del cliente). */
export function getSanitizedDataPurchaseFromStorage(): Record<
  string,
  DataPurchaseEntry
> {
  if (typeof window === "undefined") return {};

  const parsed = safeParseJson<unknown>(
    localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2),
    {},
  );

  return toApiDataPurchase(sanitizeProgressPay2(parsed).dataPurchase);
}

export function getSanitizedProgressPay2FromStorage(): StoredProgressPay2 {
  if (typeof window === "undefined") {
    return { dataPurchase: {}, pay: {} };
  }

  const parsed = safeParseJson<unknown>(
    localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2),
    {},
  );

  return sanitizeProgressPay2(parsed);
}

export function persistSanitizedProgressPay2(input: {
  dataPurchase?: Record<string, unknown>;
  pay?: { id?: number; name?: string };
  meta?: { storeIdDico?: number };
  /** Si true, reemplaza dataPurchase por completo (no merge con claves viejas). */
  replaceDataPurchase?: boolean;
}): StoredProgressPay2 {
  const current = getSanitizedProgressPay2FromStorage();

  const nextDataPurchase =
    input.dataPurchase !== undefined
      ? input.replaceDataPurchase
        ? sanitizeDataPurchase(input.dataPurchase)
        : {
            ...current.dataPurchase,
            ...sanitizeDataPurchase(input.dataPurchase),
          }
      : current.dataPurchase;

  const hasDicotechGroup = Object.keys(nextDataPurchase).some((key) =>
    key.endsWith("-3"),
  );

  const merged = sanitizeProgressPay2({
    dataPurchase: nextDataPurchase,
    pay: { ...current.pay, ...(input.pay || {}) },
    meta: hasDicotechGroup ? { ...current.meta, ...(input.meta || {}) } : {},
  });

  safeSetJson(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2, merged);
  return merged;
}

export function persistCartLineRefs(products: ProductI[]): void {
  safeSetJson(CHECKOUT_STORAGE_KEYS.DATA_CART, toCartLineRefs(products));
}

export function persistBuyNowRef(product: ProductI): void {
  safeSetJson(CHECKOUT_STORAGE_KEYS.BUY_NOW, toBuyNowRef(product));
}

export function readBuyNowRefFromStorage() {
  if (typeof window === "undefined") return null;

  return parseBuyNowRef(
    safeParseJson(
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.BUY_NOW),
      null,
    ),
  );
}

export function getApiDataPurchase(
  dataPurchase?: Record<string, unknown>,
): Record<string, DataPurchaseEntry> {
  return toApiDataPurchase(sanitizeDataPurchase(dataPurchase));
}

export function filterDataPurchaseByGroupKeys(
  dataPurchase: Record<string, DataPurchaseEntry>,
  groupKeys: Iterable<string>,
): Record<string, DataPurchaseEntry> {
  const keys = new Set(groupKeys);
  return Object.fromEntries(
    Object.entries(dataPurchase).filter(([key]) => keys.has(key)),
  );
}
