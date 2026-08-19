import type { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import type { SalesByUserI } from "../interfaces/compras/salesByUser.interface";

function toMoney(value: unknown): number {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100) / 100;
}

export type OrderCostBreakdown = {
  productsSubtotal: number;
  shippingTotal: number;
  insuranceTotal: number;
  grandTotal: number;
};

export function getHistoryOrderCostBreakdown(
  order: HistoryComprasI,
): OrderCostBreakdown {
  const productsSubtotal = (order.products ?? []).reduce(
    (sum, product) =>
      sum + toMoney(product.price) * toMoney(product.quantity || 1),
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

  const grandTotal =
    order.totalSales != null && Number.isFinite(Number(order.totalSales))
      ? toMoney(order.totalSales)
      : toMoney(productsSubtotal + shippingTotal + insuranceTotal);

  return {
    productsSubtotal,
    shippingTotal,
    insuranceTotal,
    grandTotal,
  };
}

export function getSalesByUserCostBreakdown(
  order: SalesByUserI,
): OrderCostBreakdown {
  const { shippingTotal, insuranceTotal } = (order.shipments ?? []).reduce(
    (acc, shipment) => {
      acc.shippingTotal += toMoney(shipment.shippingCost);
      acc.insuranceTotal += toMoney(shipment.insuranceCost);
      return acc;
    },
    { shippingTotal: 0, insuranceTotal: 0 },
  );

  const roundedShipping = Math.round(shippingTotal * 100) / 100;
  const roundedInsurance = Math.round(insuranceTotal * 100) / 100;

  const grandTotal = order.totalAmount
    ? toMoney(order.totalAmount)
    : toMoney(
        (order.sales ?? []).reduce(
          (sum, sale) => sum + toMoney(sale.quantity) * toMoney(sale.total),
          0,
        ) +
          roundedShipping +
          roundedInsurance,
      );

  const productsSubtotal =
    order.totalAmount || order.salesPagination
      ? Math.max(0, toMoney(grandTotal - roundedShipping - roundedInsurance))
      : (order.sales ?? []).reduce(
          (sum, sale) => sum + toMoney(sale.quantity) * toMoney(sale.total),
          0,
        );

  return {
    productsSubtotal,
    shippingTotal: roundedShipping,
    insuranceTotal: roundedInsurance,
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
