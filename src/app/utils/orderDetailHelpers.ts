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

export function shouldShowShipmentTracking(status?: string | null): boolean {
  const normalized = String(status ?? "").toLowerCase();
  return normalized !== "entregado" && normalized !== "cancelado";
}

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

function isPickupShipment(
  shipment: SalesByUserI["shipments"][number],
): boolean {
  const shipmentMethod = String(shipment.shipping_method ?? "").toLowerCase();
  if (PICKUP_SHIPPING_METHODS.has(shipmentMethod)) return true;
  if (HOME_DELIVERY_SHIPPING_METHODS.has(shipmentMethod)) return false;
  return !shipmentHasDeliveryAddress(shipment);
}

function isHomeDeliveryShipment(
  shipment: SalesByUserI["shipments"][number],
): boolean {
  const shipmentMethod = String(shipment.shipping_method ?? "").toLowerCase();
  if (HOME_DELIVERY_SHIPPING_METHODS.has(shipmentMethod)) return true;
  if (PICKUP_SHIPPING_METHODS.has(shipmentMethod)) return false;
  return shipmentHasDeliveryAddress(shipment);
}

export type OrderDeliverySummary = {
  hasHomeDelivery: boolean;
  hasPickup: boolean;
  isMixed: boolean;
};

export function getOrderDeliverySummary(
  data: SalesByUserI | null,
): OrderDeliverySummary {
  const shipments = data?.shipments ?? [];
  let hasHomeDelivery = false;
  let hasPickup = false;

  for (const shipment of shipments) {
    if (isPickupShipment(shipment)) {
      hasPickup = true;
    } else if (isHomeDeliveryShipment(shipment)) {
      hasHomeDelivery = true;
    }
  }

  return {
    hasHomeDelivery,
    hasPickup,
    isMixed: hasHomeDelivery && hasPickup,
  };
}

export type OrderDeliveryProduct = {
  idSale: number;
  idProduct: number;
  name: string;
  quantity: number;
};

function buildSalesByShipmentMap(
  data: SalesByUserI | null,
): Map<number, OrderDeliveryProduct[]> {
  const map = new Map<number, OrderDeliveryProduct[]>();
  const sales = data?.sales ?? [];
  const shipments = [...(data?.shipments ?? [])].sort(
    (a, b) => Number(a.idShipment) - Number(b.idShipment),
  );
  const hasLinkedShipmentIds = sales.some(
    (sale) => sale.shipmentId != null && Number(sale.shipmentId) > 0,
  );

  sales.forEach((sale, index) => {
    let shipmentId = Number(sale.shipmentId ?? 0);

    if (!shipmentId && !hasLinkedShipmentIds && shipments[index]) {
      shipmentId = Number(shipments[index].idShipment);
    }

    if (!shipmentId) return;

    const list = map.get(shipmentId) ?? [];
    list.push({
      idSale: Number(sale.idSale),
      idProduct: Number(sale.productId),
      name: sale.products?.name?.trim() || "Producto",
      quantity: Number(sale.quantity) || 1,
    });
    map.set(shipmentId, list);
  });

  return map;
}

function appendShipmentProducts(
  target: OrderDeliveryProduct[],
  shipmentId: number,
  salesByShipment: Map<number, OrderDeliveryProduct[]>,
): void {
  const products = salesByShipment.get(shipmentId) ?? [];
  for (const product of products) {
    if (target.some((item) => item.idSale === product.idSale)) continue;
    target.push(product);
  }
}

export type OrderPickupLocation = {
  storeId: number;
  branchName: string;
  status?: string | null;
  products: OrderDeliveryProduct[];
};

export function formatBranchDisplayName(
  branch?: SalesByUserI["shipments"][number]["branch"],
  storeId?: number | null,
): string {
  const name = String(branch?.name ?? "").toLowerCase();

  if (name.includes("leon2") || name.includes("león") || name.includes("leon")) {
    return "PCinBOX-León";
  }
  if (name.includes("santafe") || name.includes("santa fe")) {
    return "PCinBOX-SFD";
  }
  if (name.includes("ag2d")) {
    return "PCinBOX-AG2D";
  }
  if (name.includes("gremial") || name.includes("agd")) {
    return "PCinBOX-AGD";
  }
  if (name.includes("cdmx")) {
    return "PCinBOX-CDMX";
  }
  if (name.includes("gdl")) {
    return "PCinBOX-GDL";
  }
  if (branch?.city) {
    return `PCinBOX ${branch.city}`;
  }
  if (storeId) {
    return `Sucursal #${storeId}`;
  }
  return "PCinBOX";
}

export function getOrderPickupLocations(
  data: SalesByUserI | null,
): OrderPickupLocation[] {
  if (!data?.shipments?.length) return [];

  const salesByShipment = buildSalesByShipmentMap(data);
  const grouped = new Map<number, OrderPickupLocation>();

  for (const shipment of data.shipments) {
    if (!isPickupShipment(shipment)) continue;

    const storeId = Number(shipment.storeId ?? 0);
    if (!storeId) continue;

    const shipmentId = Number(shipment.idShipment);
    const existing = grouped.get(storeId);

    if (existing) {
      appendShipmentProducts(existing.products, shipmentId, salesByShipment);
      continue;
    }

    const products: OrderDeliveryProduct[] = [];
    appendShipmentProducts(products, shipmentId, salesByShipment);

    grouped.set(storeId, {
      storeId,
      branchName: formatBranchDisplayName(shipment.branch, storeId),
      status: shipment.status ?? null,
      products,
    });
  }

  return [...grouped.values()];
}

export type OrderDeliveryAddress = {
  idAddress: number;
  address: NonNullable<SalesByUserI["shipments"][number]["addresses"]>;
  shippingMethod?: string | null;
  trackingNumber?: string | null;
  status?: string | null;
  products: OrderDeliveryProduct[];
};

export function getOrderDeliveryAddresses(
  data: SalesByUserI | null,
): OrderDeliveryAddress[] {
  if (!data?.shipments?.length) return [];

  const salesByShipment = buildSalesByShipmentMap(data);
  const grouped = new Map<number, OrderDeliveryAddress>();

  for (const shipment of data.shipments) {
    if (isPickupShipment(shipment)) continue;

    const address = shipment.addresses;
    if (!address?.street?.trim()) continue;

    const idAddress = Number(address.idAddress ?? shipment.addressId ?? 0);
    if (!idAddress) continue;

    const shipmentId = Number(shipment.idShipment);
    const existing = grouped.get(idAddress);

    if (existing) {
      appendShipmentProducts(existing.products, shipmentId, salesByShipment);
      if (!existing.trackingNumber && shipment.trackingNumber) {
        existing.trackingNumber = shipment.trackingNumber;
      }
      if (!existing.status && shipment.status) {
        existing.status = shipment.status;
      }
      continue;
    }

    const products: OrderDeliveryProduct[] = [];
    appendShipmentProducts(products, shipmentId, salesByShipment);

    grouped.set(idAddress, {
      idAddress,
      address,
      shippingMethod: shipment.shipping_method ?? null,
      trackingNumber: shipment.trackingNumber ?? null,
      status: shipment.status ?? null,
      products,
    });
  }

  return [...grouped.values()];
}

export function formatShipmentMethodLabel(method?: string | null): string {
  const normalized = String(method ?? "").toLowerCase();
  if (normalized === "estafeta") return "Estafeta";
  if (normalized === "paqueteexpress") return "Paquete Express";
  if (normalized === "envioleon") return "Envío León";
  return "";
}

export function formatDeliveryAddressLines(
  address: NonNullable<SalesByUserI["shipments"][number]["addresses"]>,
): { primary: string; secondary: string } {
  const streetLine = [
    address.street,
    address.noExt ? `#${address.noExt}` : "",
    address.noInt ? `Int. ${address.noInt}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const secondary = [
    address.cologne,
    `${address.city}, ${address.state}`,
    address.postalCode ? `CP ${address.postalCode}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return { primary: streetLine, secondary };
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
    const summary = getOrderDeliverySummary(data);
    if (summary.isMixed) return "delivered";
    return pickup ? "pickup" : "delivered";
  }

  return null;
}

export function getOrderDetailHeader(
  mode: OrderDetailMode,
  options?: { isMixed?: boolean },
): {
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

  if (options?.isMixed) {
    return {
      label: "Pedido completado",
      subtitle: "Entrega a domicilio y recogida en sucursal",
    };
  }

  return {
    label: "Pedido completado",
    subtitle: "Entregado exitosamente",
  };
}
