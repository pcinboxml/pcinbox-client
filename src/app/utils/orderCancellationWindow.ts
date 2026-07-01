import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";

export const ORDER_CANCELLATION_WINDOW_MS = 24 * 60 * 60 * 1000;

export const ORDER_CANCELLATION_EXPIRED_MESSAGE =
  "Ya no es posible cancelar esta compra. El plazo de cancelación es de 24 horas después del pago.";

function isOrderPaid(historyCompra: HistoryComprasI): boolean {
  return (
    historyCompra.products?.some((product) => product.status === "paid") ??
    false
  );
}

export function resolveOrderPaidAt(
  historyCompra: HistoryComprasI,
): Date | null {
  if (!isOrderPaid(historyCompra)) return null;

  const paidAt = historyCompra.updatedAt || historyCompra.createdAt;
  if (!paidAt) return null;

  const date = new Date(paidAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isOrderWithinCancellationWindow(
  historyCompra: HistoryComprasI,
): boolean {
  const paidAt = resolveOrderPaidAt(historyCompra);
  if (!paidAt) return true;

  return Date.now() - paidAt.getTime() <= ORDER_CANCELLATION_WINDOW_MS;
}

export function isCancellationExpiredMessage(message?: string): boolean {
  if (!message) return false;
  const normalized = message.toLowerCase();
  return (
    normalized.includes("24 horas") ||
    normalized.includes("plazo de cancelación")
  );
}
