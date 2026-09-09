import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import {
  getBusinessAwareDeadline,
} from "./mexicoBusinessDays";

export const ORDER_CANCELLATION_WINDOW_MS = 24 * 60 * 60 * 1000;

export const ORDER_CANCELLATION_EXPIRED_MESSAGE =
  "Ya no es posible cancelar esta compra. El plazo es de 24 horas después del pago; si vence en fin de semana o día festivo nacional de descanso obligatorio, se extiende al siguiente día hábil.";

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

  const paidAt = historyCompra.createdAt;
  if (!paidAt) return null;

  const date = new Date(paidAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getOrderCancellationDeadline(
  historyCompra: HistoryComprasI | null | undefined,
): Date | null {
  if (!historyCompra) return null;
  const paidAt = resolveOrderPaidAt(historyCompra);
  if (!paidAt) return null;
  return getBusinessAwareDeadline(paidAt, ORDER_CANCELLATION_WINDOW_MS);
}

export function getHoursRemainingToCancel(
  historyCompra: HistoryComprasI | null | undefined,
): number | null {
  if (!historyCompra) return null;

  const deadline = getOrderCancellationDeadline(historyCompra);
  if (!deadline) return null;

  const remainingMs = deadline.getTime() - Date.now();
  if (remainingMs <= 0) return 0;

  return Math.ceil(remainingMs / (60 * 60 * 1000));
}

export function isOrderWithinCancellationWindow(
  historyCompra: HistoryComprasI,
): boolean {
  const paidAt = resolveOrderPaidAt(historyCompra);
  if (!paidAt) return true;

  const deadline = getBusinessAwareDeadline(
    paidAt,
    ORDER_CANCELLATION_WINDOW_MS,
  );
  return Date.now() <= deadline.getTime();
}

export function isCancellationWindowExpired(
  historyCompra: HistoryComprasI,
): boolean {
  return !isOrderWithinCancellationWindow(historyCompra);
}

export function isCancellationExpiredMessage(message?: string): boolean {
  if (!message) return false;
  const normalized = message.toLowerCase();
  return (
    normalized.includes("24 horas") ||
    normalized.includes("plazo de cancelación") ||
    normalized.includes("fecha de tu compra") ||
    normalized.includes("día hábil") ||
    normalized.includes("dia habil")
  );
}
