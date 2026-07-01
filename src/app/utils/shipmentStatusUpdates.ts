import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import { SalesByUserI } from "../interfaces/compras/salesByUser.interface";
import type { ShipmentStatusPayload } from "../hooks/useShipmentStatusSocket";

export function applyShipmentStatusToHistory(
  orders: HistoryComprasI[],
  data: ShipmentStatusPayload,
): HistoryComprasI[] {
  return orders.map((item) => {
    if (Number(item.idOrder) !== Number(data.idOrder)) return item;

    return {
      ...item,
      products: item.products?.map((product) => {
        const matchesShipment =
          product?.idShipment != null &&
          Number(product.idShipment) === Number(data.idShipment);
        const singleProductOrder = item.products?.length === 1;

        if (matchesShipment || singleProductOrder) {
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
