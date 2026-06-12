/**
 * Claves de localStorage usadas en el flujo de checkout.
 * Centralizadas para evitar strings dispersos y olvidos al limpiar.
 */
export const CHECKOUT_STORAGE_KEYS = {
  PROGRESS_PAY: "progressPay",
  PROGRESS_PAY2: "progressPay2",
  DATA_CART: "dataCartStorage",
  DATA_CART_LEGACY: "dataCart",
  CHECKOUT_MODE: "checkout_mode",
  CHECKOUT_STEP: "checkout_step",
  CHECKOUT_SNAPSHOT: "checkout_products_snapshot",
  BUY_NOW: "buyNowProduct",
} as const;

export const DEFAULT_PROGRESS_PAY = {
  optionSend: { name: "", address: 0, costo: 0 },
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
}
