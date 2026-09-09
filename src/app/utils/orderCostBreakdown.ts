import type { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import type { SalesByUserI } from "../interfaces/compras/salesByUser.interface";

function toMoney(value: unknown): number {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100) / 100;
}

function hasMoneyValue(value: unknown): boolean {
  if (value == null || value === "") return false;
  return Number.isFinite(Number(value));
}

export type OrderCostBreakdown = {
  productsSubtotal: number;
  shippingTotal: number;
  insuranceTotal: number;
  grandTotal: number;
};

/** `sales.total` en DB es el importe de línea (unitario × cantidad). */
export function getSaleLineTotal(sale: {
  total?: unknown;
  price?: unknown;
  quantity?: unknown;
  lineTotal?: unknown;
}): number {
  if (hasMoneyValue(sale.lineTotal)) return toMoney(sale.lineTotal);
  if (hasMoneyValue(sale.total)) return toMoney(sale.total);
  return toMoney(sale.price) * Math.max(1, toMoney(sale.quantity || 1));
}

export function getSaleUnitPrice(sale: {
  total?: unknown;
  price?: unknown;
  quantity?: unknown;
  lineTotal?: unknown;
}): number {
  const qty = Math.max(1, toMoney(sale.quantity || 1));
  const line = getSaleLineTotal(sale);
  if (hasMoneyValue(sale.total) || hasMoneyValue(sale.lineTotal)) {
    return toMoney(line / qty);
  }
  if (hasMoneyValue(sale.price)) return toMoney(sale.price);
  return line;
}

export function getHistoryOrderCostBreakdown(
  order: HistoryComprasI,
): OrderCostBreakdown {
  const productsSubtotal = (order.products ?? []).reduce(
    (sum, product) => sum + getSaleLineTotal(product),
    0,
  );

  const shippingTotal =
    order.shippingTotal != null
      ? toMoney(order.shippingTotal)
      : (order.products ?? []).reduce(
          (sum, product) => sum + toMoney(product.shippingCost),
          0,
        );

  const insuranceTotal =
    order.insuranceTotal != null
      ? toMoney(order.insuranceTotal)
      : (order.products ?? []).reduce(
          (sum, product) => sum + toMoney(product.insuranceCost),
          0,
        );

  const grandTotal = hasMoneyValue(order.totalSales)
    ? toMoney(order.totalSales)
    : toMoney(productsSubtotal + shippingTotal + insuranceTotal);

  const resolvedProductsSubtotal = hasMoneyValue(order.totalSales)
    ? Math.max(0, toMoney(grandTotal - shippingTotal - insuranceTotal))
    : productsSubtotal;

  return {
    productsSubtotal: resolvedProductsSubtotal,
    shippingTotal,
    insuranceTotal,
    grandTotal,
  };
}

export function getSalesByUserCostBreakdown(
  order: SalesByUserI,
): OrderCostBreakdown {
  const fromShipments = (order.shipments ?? []).reduce(
    (acc, shipment) => {
      acc.shippingTotal += toMoney(shipment.shippingCost);
      acc.insuranceTotal += toMoney(shipment.insuranceCost);
      return acc;
    },
    { shippingTotal: 0, insuranceTotal: 0 },
  );

  const shippingTotal = hasMoneyValue(order.shippingTotal)
    ? toMoney(order.shippingTotal)
    : Math.round(fromShipments.shippingTotal * 100) / 100;

  const insuranceTotal = hasMoneyValue(order.insuranceTotal)
    ? toMoney(order.insuranceTotal)
    : Math.round(fromShipments.insuranceTotal * 100) / 100;

  const productsFromSales = (order.sales ?? []).reduce(
    (sum, sale) => sum + getSaleLineTotal(sale),
    0,
  );

  const grandTotal = hasMoneyValue(order.totalAmount)
    ? toMoney(order.totalAmount)
    : toMoney(productsFromSales + shippingTotal + insuranceTotal);

  // Con total de orden o paginación, el subtotal de productos se deriva del total
  // para que coincida con historial aunque la página de sales esté incompleta.
  const productsSubtotal =
    hasMoneyValue(order.totalAmount) || order.salesPagination
      ? Math.max(0, toMoney(grandTotal - shippingTotal - insuranceTotal))
      : productsFromSales;

  return {
    productsSubtotal,
    shippingTotal,
    insuranceTotal,
    grandTotal,
  };
}

export function getAdminOrderCostBreakdown(order: {
  totalAmount?: unknown;
  shippingTotal?: unknown;
  insuranceTotal?: unknown;
  products?: Array<{
    address?: {
      shippingCost?: unknown;
      insuranceCost?: unknown;
    } | null;
  }>;
}): OrderCostBreakdown {
  const shippingTotal =
    order.shippingTotal != null
      ? toMoney(order.shippingTotal)
      : (order.products ?? []).reduce(
          (sum, product) => sum + toMoney(product.address?.shippingCost),
          0,
        );

  const insuranceTotal =
    order.insuranceTotal != null
      ? toMoney(order.insuranceTotal)
      : (order.products ?? []).reduce(
          (sum, product) => sum + toMoney(product.address?.insuranceCost),
          0,
        );

  const grandTotal = toMoney(order.totalAmount);

  const productsSubtotal = Math.max(
    0,
    toMoney(grandTotal - shippingTotal - insuranceTotal),
  );

  return {
    productsSubtotal,
    shippingTotal,
    insuranceTotal,
    grandTotal,
  };
}
