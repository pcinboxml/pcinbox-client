import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import { SalesByUserI } from "../interfaces/compras/salesByUser.interface";
import type { ShipmentStatusPayload } from "../utils/shipmentStatusBus";

export function applyShipmentStatusToHistory(
  orders: HistoryComprasI[],
  data: ShipmentStatusPayload,
): HistoryComprasI[] {
  return orders.map((item) => {
    if (Number(item.idOrder) !== Number(data.idOrder)) return item;

    const products = item.products ?? [];
    const hasShipmentMatch =
      data.idShipment != null &&
      products.some(
        (product) =>
          product?.idShipment != null &&
          Number(product.idShipment) === Number(data.idShipment),
      );

    return {
      ...item,
      products: products.map((product) => {
        const matchesShipment =
          data.idShipment != null &&
          product?.idShipment != null &&
          Number(product.idShipment) === Number(data.idShipment);
        const singleProductOrder = products.length === 1;
        const shouldUpdate =
          matchesShipment ||
          singleProductOrder ||
          (!hasShipmentMatch && product?.idShipment == null);

        if (shouldUpdate) {
          return { ...product, statusShip: data.status };
        }

        return product;
      }),
    };
  });
}

export function applyShipmentStatusToOrderDetail(
  order: SalesByUserI | null,
  data: ShipmentStatusPayload,
): SalesByUserI | null {
  if (!order || Number(order.idOrder) !== Number(data.idOrder)) return order;

  const statusChangedAt =
    data.statusChangedAt ??
    (["entregado", "disponible", "cancelado"].includes(
      String(data.status ?? "").toLowerCase(),
    )
      ? new Date().toISOString()
      : null);

  return {
    ...order,
    shipments: (order.shipments ?? []).map((shipment) => {
      const matchesShipment =
        data.idShipment != null &&
        Number(shipment.idShipment) === Number(data.idShipment);
      const singleShipment = (order.shipments ?? []).length === 1;

      if (matchesShipment || (singleShipment && data.idShipment == null)) {
        return {
          ...shipment,
          status: data.status,
          statusChangedAt: statusChangedAt ?? null,
          lastUpdated: statusChangedAt ?? shipment.lastUpdated,
        };
      }

      return shipment;
    }),
    sales: (order.sales ?? []).map((sale) => {
      const matchesSale =
        data.idSale != null && Number(sale.idSale) === Number(data.idSale);
      const matchesShipment =
        data.idShipment != null &&
        sale.shipmentId != null &&
        Number(sale.shipmentId) === Number(data.idShipment);
      const singleSale = (order.sales ?? []).length === 1;

      if (matchesSale || matchesShipment || singleSale) {
        return {
          ...sale,
          shipStatus: data.status,
          statusChangedAt: statusChangedAt ?? null,
        };
      }

      return sale;
    }),
  };
}
