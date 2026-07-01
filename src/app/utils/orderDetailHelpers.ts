import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import { SalesByUserI } from "../interfaces/compras/salesByUser.interface";

const DETAIL_ELIGIBLE_PRODUCT_STATUSES = new Set([
  "entregado",
  "disponible",
  "cancelado",
  "completada",
  "completado",
]);

const COMPLETED_SHIPMENT_STATUSES = new Set([
  "entregado",
  "disponible",
  "completada",
  "completado",
]);

const PICKUP_SHIPPING_METHODS = new Set(["sucursal", "sucursalext"]);

const HOME_DELIVERY_SHIPPING_METHODS = new Set([
  "estafeta",
  "paqueteexpress",
  "envioleon",
]);

function shipmentHasDeliveryAddress(
  shipment: SalesByUserI["shipments"][number],
): boolean {
  if (shipment.addressId != null && Number(shipment.addressId) > 0) {
    return true;
  }

  return Boolean(shipment.addresses?.street?.trim());
}

export function isPickupOrder(data: SalesByUserI | null): boolean {
  if (!data) return false;

  const orderMethod = String(data.shipping_method ?? "").toLowerCase();
  if (PICKUP_SHIPPING_METHODS.has(orderMethod)) return true;
  if (HOME_DELIVERY_SHIPPING_METHODS.has(orderMethod)) return false;

  const shipments = data.shipments ?? [];
  if (shipments.length === 0) return false;

  return shipments.every((shipment) => {
    const shipmentMethod = String(shipment.shipping_method ?? "").toLowerCase();
    if (PICKUP_SHIPPING_METHODS.has(shipmentMethod)) return true;
    if (HOME_DELIVERY_SHIPPING_METHODS.has(shipmentMethod)) return false;
    return !shipmentHasDeliveryAddress(shipment);
  });
}

export function isHomeDeliveryOrder(data: SalesByUserI | null): boolean {
  return !isPickupOrder(data);
}

export type OrderDetailMode = "delivered" | "pickup" | "cancelled";

export function canViewOrderDetails(historyCompra: HistoryComprasI): boolean {
  const products = historyCompra.products || [];
  if (products.length === 0) return false;

  return products.every((item) =>
    DETAIL_ELIGIBLE_PRODUCT_STATUSES.has(
      String(item.statusShip ?? "").toLowerCase(),
    ),
  );
}

export function resolveOrderDetailMode(
  data: SalesByUserI | null,
): OrderDetailMode | null {
  if (!data?.sales?.length) return null;

  const shipmentStatuses = (data.shipments ?? []).map((s) =>
    String(s.status ?? "").toLowerCase(),
  );

  if (
    data.status === "cancelled" ||
    shipmentStatuses.some((status) => status === "cancelado")
  ) {
    return "cancelled";
  }

  if (data.status !== "paid" || shipmentStatuses.length === 0) {
    return null;
  }

  const pickup = isPickupOrder(data);

  if (shipmentStatuses.every((status) => status === "disponible")) {
    return "pickup";
  }

  if (
    shipmentStatuses.every((status) => COMPLETED_SHIPMENT_STATUSES.has(status))
  ) {
    return pickup ? "pickup" : "delivered";
  }

  return null;
}

export function getOrderDetailHeader(mode: OrderDetailMode): {
  label: string;
  subtitle: string;
} {
  if (mode === "cancelled") {
    return {
      label: "Compra cancelada",
      subtitle: "Esta compra fue cancelada",
    };
  }

  if (mode === "pickup") {
    return {
      label: "Pedido completado",
      subtitle: "Recogido en sucursal PCInbox",
    };
  }

  return {
    label: "Pedido completado",
    subtitle: "Entregado exitosamente",
  };
}
