import ProductI from "../interfaces/products/product.interface";
import { persistBuyNowRef, persistCartLineRefs } from "./checkoutPersistence";
import { jsonReplacer } from "./jsonSafe";

/**
 * Claves de localStorage usadas en el flujo de checkout.
 * Centralizadas para evitar strings dispersos y olvidos al limpiar.
 */
export const CHECKOUT_STORAGE_KEYS = {
  PROGRESS_PAY: "progressPay",
  PROGRESS_PAY2: "progressPay2",
  DATA_CART: "dataCartStorage",
  /** @deprecated Solo migración; no escribir en flujos nuevos */
  DATA_CART_LEGACY: "dataCart",
  CHECKOUT_MODE: "checkout_mode",
  CHECKOUT_STEP: "checkout_step",
  CHECKOUT_SNAPSHOT: "checkout_products_snapshot",
  BUY_NOW: "buyNowProduct",
} as const;

export const SESSION_STORAGE_KEYS = {
  CHECKOUT_PENDING_PAYMENT: "checkout_pending_payment",
  MP_PENDING_PREFERENCE_ID: "mp_pending_preference_id",
  MP_PENDING_ORDER_ID: "mp_pending_order_id",
} as const;

export type CheckoutMode = "cart" | "buy_now";

export const DEFAULT_PROGRESS_PAY = {
  optionSend: { name: "", address: 0 },
  methodPay: { name: "", typeMethod: "", idCard: "" },
};

export const DEFAULT_PROGRESS_PAY2 = {
  dataPurchase: {},
  pay: {},
};

export type ClearCheckoutOptions = {
  /** Vacía carrito en localStorage (default: true) */
  clearCart?: boolean;
  /** Elimina progressPay legacy (default: true) */
  clearProgressPay?: boolean;
};

/**
 * Limpia únicamente localStorage del checkout.
 * Usar junto con reset de estado React vía `useStorage().clearCheckoutState`.
 */
/**
 * Reinicia solo el progreso del checkout (envío, pago, pasos).
 * Conserva carrito y modo buy_now.
 */
export function resetCheckoutProgressLocal(): void {
  if (typeof window === "undefined") return;

  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY);
}

export function clearSessionCheckoutFlags(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SESSION_STORAGE_KEYS.CHECKOUT_PENDING_PAYMENT);
}

export function clearCheckoutStorageLocal(
  options: ClearCheckoutOptions = {},
): void {
  if (typeof window === "undefined") return;

  const { clearCart = true, clearProgressPay = true } = options;

  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.BUY_NOW);

  if (clearProgressPay) {
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY);
  }

  if (clearCart) {
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
  }

  clearSessionCheckoutFlags();
}

/** Inicia checkout de un solo producto (Comprar ahora). */
export function startBuyNowFlow(product: ProductI): void {
  if (typeof window === "undefined") return;
  resetCheckoutProgressLocal();
  persistBuyNowRef(product);
  localStorage.setItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE, "buy_now");
}

/** Inicia checkout del carrito completo. */
export function startCartCheckoutFlow(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.BUY_NOW);
  localStorage.setItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE, "cart");
  resetCheckoutProgressLocal();
}

export function persistCartProducts(products: ProductI[]): void {
  persistCartLineRefs(products);
}

export function syncCheckoutProductsSnapshot(
  products: Array<{
    idProduct: string | number;
    quantity: number;
    storeId?: string | number | null;
    providerId?: string | number | null;
  }>,
): void {
  safeSetJson(
    CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT,
    products.map((p) => ({
      id: Number(p.idProduct),
      quantity: Number(p.quantity),
      storeId:
        p.storeId == null ||
        p.storeId === "" ||
        String(p.storeId) === "null"
          ? null
          : Number(p.storeId),
      providerId:
        p.providerId == null || p.providerId === ""
          ? null
          : Number(p.providerId),
    })),
  );
}

export function markCheckoutPendingPayment(): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    SESSION_STORAGE_KEYS.CHECKOUT_PENDING_PAYMENT,
    "1",
  );
}

export function storeMercadoPagoPendingCheckout(
  preferenceId: string,
  orderId: number | string,
): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    SESSION_STORAGE_KEYS.MP_PENDING_PREFERENCE_ID,
    preferenceId,
  );
  sessionStorage.setItem(
    SESSION_STORAGE_KEYS.MP_PENDING_ORDER_ID,
    String(orderId),
  );
}

export function clearMercadoPagoPendingCheckout(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SESSION_STORAGE_KEYS.MP_PENDING_PREFERENCE_ID);
  sessionStorage.removeItem(SESSION_STORAGE_KEYS.MP_PENDING_ORDER_ID);
}

export function readMercadoPagoPendingCheckout(): {
  preferenceId: string | null;
  orderId: string | null;
} {
  if (typeof window === "undefined") {
    return { preferenceId: null, orderId: null };
  }

  return {
    preferenceId: sessionStorage.getItem(
      SESSION_STORAGE_KEYS.MP_PENDING_PREFERENCE_ID,
    ),
    orderId: sessionStorage.getItem(SESSION_STORAGE_KEYS.MP_PENDING_ORDER_ID),
  };
}

export function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSetJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value, jsonReplacer));
  } catch (error) {
    console.error(`Error writing ${key} to localStorage:`, error);
  }
}
