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
    const hasShipmentMatch = products.some(
      (product) =>
        product?.idShipment != null &&
        Number(product.idShipment) === Number(data.idShipment),
    );

    return {
      ...item,
      products: products.map((product) => {
        const matchesShipment =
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

  return {
    ...order,
    shipments: (order.shipments ?? []).map((shipment) => {
      const matchesShipment =
        Number(shipment.idShipment) === Number(data.idShipment);
      const singleShipment = (order.shipments ?? []).length === 1;

      if (matchesShipment || singleShipment) {
        return {
          ...shipment,
          status: data.status,
          lastUpdated: new Date().toISOString(),
        };
      }

      return shipment;
    }),
  };
}
