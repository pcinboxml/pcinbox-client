const PENDING_CLEANUP_KEY = "checkout_pending_cart_cleanup";
const CLEANED_ORDER_PREFIX = "cart_cleared_for_order_";

function normalizeOrderId(orderId: number | string | null | undefined): string | null {
  if (orderId == null || orderId === "") return null;
  const normalized = String(orderId).trim();
  return normalized || null;
}

/** Navegación con botón Atrás/Adelante del navegador. */
export function isBrowserHistoryNavigation(): boolean {
  if (typeof window === "undefined") return false;

  const nav = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;

  return nav?.type === "back_forward";
}

export function isCartAlreadyCleanedForOrder(
  orderId: number | string | null | undefined,
): boolean {
  const normalized = normalizeOrderId(orderId);
  if (!normalized || typeof sessionStorage === "undefined") return false;

  return sessionStorage.getItem(`${CLEANED_ORDER_PREFIX}${normalized}`) === "1";
}

/**
 * Marca el pedido de la sesión actual de checkout como elegible para vaciar carrito.
 * Llamar al crear el pedido o al regresar de la pasarela (no en historial).
 */
export function markCheckoutOrderPendingCleanup(
  orderId: number | string | null | undefined,
): void {
  const normalized = normalizeOrderId(orderId);
  if (!normalized || typeof sessionStorage === "undefined") return;
  if (isBrowserHistoryNavigation()) return;
  if (isCartAlreadyCleanedForOrder(normalized)) return;

  sessionStorage.setItem(PENDING_CLEANUP_KEY, normalized);
}

export function getCheckoutOrderPendingCleanup(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage.getItem(PENDING_CLEANUP_KEY);
}

function markCartCleanedForOrder(orderId: string) {
  sessionStorage.setItem(`${CLEANED_ORDER_PREFIX}${orderId}`, "1");
  sessionStorage.removeItem(PENDING_CLEANUP_KEY);
}

export type ShouldClearCartForOrderResult =
  | { allowed: true; orderId: string }
  | { allowed: false; reason: string };

/**
 * ¿Es seguro vaciar el carrito para este pedido?
 * Evita borrar carrito nuevo si el usuario vuelve con "Atrás" a pay-end / estatus antiguos.
 */
export function shouldClearCartForOrder(
  orderId: number | string | null | undefined,
): ShouldClearCartForOrderResult {
  const normalized = normalizeOrderId(orderId);
  if (!normalized) {
    return { allowed: false, reason: "missing_order_id" };
  }

  if (typeof sessionStorage === "undefined") {
    return { allowed: false, reason: "no_session_storage" };
  }

  if (isBrowserHistoryNavigation()) {
    return { allowed: false, reason: "history_navigation" };
  }

  if (isCartAlreadyCleanedForOrder(normalized)) {
    return { allowed: false, reason: "already_cleaned" };
  }

  const pending = getCheckoutOrderPendingCleanup();
  if (!pending || pending !== normalized) {
    return { allowed: false, reason: "order_not_pending_cleanup" };
  }

  return { allowed: true, orderId: normalized };
}

export function completeCartCleanupForOrder(
  orderId: number | string | null | undefined,
): void {
  const normalized = normalizeOrderId(orderId);
  if (!normalized || typeof sessionStorage === "undefined") return;
  markCartCleanedForOrder(normalized);
}
