import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import { SalesByUserI } from "../interfaces/compras/salesByUser.interface";
import type { ShipmentStatusPayload } from "../utils/shipmentStatusBus";

function resolveStatusChangedAt(data: ShipmentStatusPayload): string {
  return data.statusChangedAt || new Date().toISOString();
}

function collectSaleIds(data: ShipmentStatusPayload): Set<number> {
  const saleIdSet = new Set<number>();
  for (const id of data.idSales ?? []) {
    const n = Number(id);
    if (Number.isFinite(n) && n > 0) saleIdSet.add(n);
  }
  if (data.idSale != null && Number(data.idSale) > 0) {
    saleIdSet.add(Number(data.idSale));
  }
  return saleIdSet;
}

export function applyShipmentStatusToHistory(
  orders: HistoryComprasI[],
  data: ShipmentStatusPayload,
): HistoryComprasI[] {
  const statusChangedAt = resolveStatusChangedAt(data);
  const saleIdSet = collectSaleIds(data);

  return orders.map((item) => {
    if (Number(item.idOrder) !== Number(data.idOrder)) return item;

    const products = item.products ?? [];
    const hasShipmentMatch = products.some(
      (product) =>
        product?.idShipment != null &&
        data.idShipment != null &&
        Number(product.idShipment) === Number(data.idShipment),
    );

    return {
      ...item,
      products: products.map((product) => {
        const matchesSale =
          saleIdSet.size > 0 &&
          product?.idSale != null &&
          saleIdSet.has(Number(product.idSale));
        const matchesShipment =
          product?.idShipment != null &&
          data.idShipment != null &&
          Number(product.idShipment) === Number(data.idShipment);
        const singleProductOrder = products.length === 1;
        const shouldUpdate =
          matchesSale ||
          matchesShipment ||
          (saleIdSet.size === 0 &&
            (singleProductOrder ||
              (!hasShipmentMatch && product?.idShipment == null)));

        if (!shouldUpdate) return product;

        return {
          ...product,
          statusShip: data.status,
          statusChangedAt,
        };
      }),
    };
  });
}

export function applyShipmentStatusToOrderDetail(
  order: SalesByUserI | null,
  data: ShipmentStatusPayload,
): SalesByUserI | null {
  if (!order || Number(order.idOrder) !== Number(data.idOrder)) return order;

  const statusChangedAt = resolveStatusChangedAt(data);
  const saleIdSet = collectSaleIds(data);
  const sales = order.sales ?? [];
  const shipments = order.shipments ?? [];

  return {
    ...order,
    shipments: shipments.map((shipment) => {
      const matchesShipment =
        data.idShipment != null &&
        Number(shipment.idShipment) === Number(data.idShipment);
      const matchesViaSales =
        saleIdSet.size > 0 &&
        sales.some(
          (sale) =>
            saleIdSet.has(Number(sale.idSale)) &&
            sale.shipmentId != null &&
            Number(sale.shipmentId) === Number(shipment.idShipment),
        );
      const singleShipment = shipments.length === 1 && saleIdSet.size === 0;

      if (!matchesShipment && !matchesViaSales && !singleShipment) {
        return shipment;
      }

      return {
        ...shipment,
        status: data.status,
        lastUpdated: statusChangedAt,
        statusChangedAt,
      };
    }),
    sales: sales.map((sale) => {
      const matchesSale =
        saleIdSet.size > 0
          ? saleIdSet.has(Number(sale.idSale))
          : data.idShipment != null &&
            sale.shipmentId != null &&
            Number(sale.shipmentId) === Number(data.idShipment);

      const singleSale = sales.length === 1 && saleIdSet.size === 0;
      if (!matchesSale && !singleSale) return sale;

      return {
        ...sale,
        shipStatus: data.status,
        statusChangedAt,
      };
    }),
  };
}
