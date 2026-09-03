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

const PICKUP_SHIPPING_METHOD = "sucursal";

/** Sucursal fija de recogida cuando shipping_method es sucursal. */
const PCINBOX_PICKUP_BRANCH_DISPLAY_NAME = "PCinBOX-León";

const HOME_DELIVERY_SHIPPING_METHODS = new Set([
  "estafeta",
  "paqueteexpress",
  "envioleon",
]);

export function normalizeShippingMethod(method?: string | null): string {
  return String(method ?? "").trim().toLowerCase();
}

export function getOrderCustomerEmail(data: SalesByUserI | null): string | null {
  const email = String(data?.customerEmail ?? "").trim();
  return email || null;
}

export function isDigitalShippingMethod(
  method?: string | null,
): boolean {
  return normalizeShippingMethod(method) === "digital";
}

export function shouldShowShipmentTracking(status?: string | null): boolean {
  const normalized = String(status ?? "").toLowerCase();
  return normalized !== "entregado" && normalized !== "cancelado";
}

function isDigitalShipment(
  shipment: SalesByUserI["shipments"][number],
): boolean {
  return isDigitalShippingMethod(shipment.shipping_method);
}

function isPickupShipment(
  shipment: SalesByUserI["shipments"][number],
): boolean {
  return (
    normalizeShippingMethod(shipment.shipping_method) === PICKUP_SHIPPING_METHOD
  );
}

function isHomeDeliveryShipment(
  shipment: SalesByUserI["shipments"][number],
): boolean {
  return HOME_DELIVERY_SHIPPING_METHODS.has(
    normalizeShippingMethod(shipment.shipping_method),
  );
}

export type OrderDeliverySummary = {
  hasHomeDelivery: boolean;
  hasPickup: boolean;
  hasDigital: boolean;
  isMixed: boolean;
};

export function getOrderDeliverySummary(
  data: SalesByUserI | null,
): OrderDeliverySummary {
  const shipments = data?.shipments ?? [];
  let hasHomeDelivery = false;
  let hasPickup = false;
  let hasDigital = false;

  for (const shipment of shipments) {
    if (isDigitalShipment(shipment)) {
      hasDigital = true;
    } else if (isPickupShipment(shipment)) {
      hasPickup = true;
    } else if (isHomeDeliveryShipment(shipment)) {
      hasHomeDelivery = true;
    }
  }

  const physicalKinds = [hasHomeDelivery, hasPickup, hasDigital].filter(Boolean)
    .length;

  return {
    hasHomeDelivery,
    hasPickup,
    hasDigital,
    isMixed: physicalKinds > 1,
  };
}

export type OrderDigitalDelivery = {
  idShipment: number;
  status?: string | null;
  products: OrderDeliveryProduct[];
};

export function getOrderDigitalDeliveries(
  data: SalesByUserI | null,
): OrderDigitalDelivery[] {
  if (!data?.shipments?.length) return [];

  const salesByShipment = buildSalesByShipmentMap(data);
  const result: OrderDigitalDelivery[] = [];

  for (const shipment of data.shipments) {
    if (!isDigitalShipment(shipment)) continue;

    const products: OrderDeliveryProduct[] = [];
    appendShipmentProducts(
      products,
      Number(shipment.idShipment),
      salesByShipment,
    );

    result.push({
      idShipment: Number(shipment.idShipment),
      status: shipment.status ?? null,
      products,
    });
  }

  return result;
}

export type OrderDeliveryProduct = {
  idSale: number;
  idProduct: number;
  name: string;
  quantity: number;
};

export function getOrderSalesCount(data: SalesByUserI | null): number {
  if (!data) return 0;
  if (data.salesPagination?.totalItems != null) {
    return Number(data.salesPagination.totalItems) || 0;
  }
  if (data.salesOverview?.length) return data.salesOverview.length;
  return data.sales?.length ?? 0;
}

type SaleGroupingRow = {
  idSale: number;
  shipmentId?: number | null;
  productId: number;
  quantity: number;
  name: string;
  providerId?: number | null;
};

function getSaleGroupingRows(data: SalesByUserI | null): SaleGroupingRow[] {
  if (!data) return [];

  if (data.salesOverview?.length) {
    return data.salesOverview.map((sale) => ({
      idSale: Number(sale.idSale),
      shipmentId: sale.shipmentId,
      productId: Number(sale.productId),
      quantity: Number(sale.quantity) || 1,
      name: sale.name?.trim() || "Producto",
      providerId: sale.providerId ?? null,
    }));
  }

  return (data.sales ?? []).map((sale) => ({
    idSale: Number(sale.idSale),
    shipmentId: sale.shipmentId,
    productId: Number(sale.productId),
    quantity: Number(sale.quantity) || 1,
    name: sale.products?.name?.trim() || "Producto",
    providerId: sale.products?.providerId ?? null,
  }));
}

function buildSalesByShipmentMap(
  data: SalesByUserI | null,
): Map<number, OrderDeliveryProduct[]> {
  const map = new Map<number, OrderDeliveryProduct[]>();
  const sales = getSaleGroupingRows(data);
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
      name: sale.name,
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
  idShipment: number;
  storeId: number;
  branchName: string;
  providerId: number | null;
  providerLabel: string;
  status?: string | null;
  products: OrderDeliveryProduct[];
};

export function formatOrderProviderLabel(
  providerId?: number | null,
): string {
  const id = Number(providerId);
  if (id === 1) return "PCinBOX";
  if (id === 2) return "TechSmart";
  if (id === 3) return "Dicotech";
  return "";
}

function resolveShipmentProviderId(
  data: SalesByUserI,
  shipmentId: number,
  products: OrderDeliveryProduct[],
): number | null {
  const sales = getSaleGroupingRows(data);
  const linked = sales.find(
    (sale) => Number(sale.shipmentId) === Number(shipmentId),
  );
  if (linked?.providerId != null) {
    return Number(linked.providerId);
  }

  const byProduct = sales.find((sale) =>
    products.some((product) => Number(product.idSale) === Number(sale.idSale)),
  );
  if (byProduct?.providerId != null) {
    return Number(byProduct.providerId);
  }

  return null;
}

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

/** Nombre de sucursal para UI: pickup usa shipping_method del shipment, no storeId de compra. */
export function resolveShipmentBranchDisplayName(
  shipment: Pick<
    SalesByUserI["shipments"][number],
    "shipping_method" | "branch" | "storeId"
  >,
): string {
  if (
    normalizeShippingMethod(shipment.shipping_method) === PICKUP_SHIPPING_METHOD
  ) {
    return PCINBOX_PICKUP_BRANCH_DISPLAY_NAME;
  }
  return formatBranchDisplayName(
    shipment.branch,
    shipment.storeId ?? null,
  );
}

/**
 * Una tarjeta por envío/pickup (no agrupar solo por storeId):
 * mismos productos en la misma sucursal pero distinto proveedor = 2 entregas.
 */
export function getOrderPickupLocations(
  data: SalesByUserI | null,
): OrderPickupLocation[] {
  if (!data?.shipments?.length) return [];

  const salesByShipment = buildSalesByShipmentMap(data);
  const result: OrderPickupLocation[] = [];

  for (const shipment of data.shipments) {
    if (!isPickupShipment(shipment)) continue;

    const shipmentId = Number(shipment.idShipment);
    if (!shipmentId) continue;

    const storeId = Number(shipment.storeId ?? 0);
    const products: OrderDeliveryProduct[] = [];
    appendShipmentProducts(products, shipmentId, salesByShipment);

    const providerId = resolveShipmentProviderId(data, shipmentId, products);

    result.push({
      idShipment: shipmentId,
      storeId,
      branchName: resolveShipmentBranchDisplayName(shipment),
      providerId,
      providerLabel: formatOrderProviderLabel(providerId),
      status: shipment.status ?? null,
      products,
    });
  }

  return result;
}

export type OrderDeliveryAddress = {
  idShipment: number;
  idAddress: number;
  address: NonNullable<SalesByUserI["shipments"][number]["addresses"]>;
  shippingMethod?: string | null;
  trackingNumber?: string | null;
  status?: string | null;
  providerId: number | null;
  providerLabel: string;
  products: OrderDeliveryProduct[];
};

export function getOrderDeliveryAddresses(
  data: SalesByUserI | null,
): OrderDeliveryAddress[] {
  if (!data?.shipments?.length) return [];

  const salesByShipment = buildSalesByShipmentMap(data);
  const result: OrderDeliveryAddress[] = [];

  for (const shipment of data.shipments) {
    if (!isHomeDeliveryShipment(shipment)) continue;

    const address = shipment.addresses;
    if (!address?.street?.trim()) continue;

    const idAddress = Number(address.idAddress ?? shipment.addressId ?? 0);
    if (!idAddress) continue;

    const shipmentId = Number(shipment.idShipment);
    if (!shipmentId) continue;

    const products: OrderDeliveryProduct[] = [];
    appendShipmentProducts(products, shipmentId, salesByShipment);
    const providerId = resolveShipmentProviderId(data, shipmentId, products);

    result.push({
      idShipment: shipmentId,
      idAddress,
      address,
      shippingMethod: shipment.shipping_method ?? null,
      trackingNumber: shipment.trackingNumber ?? null,
      status: shipment.status ?? null,
      providerId,
      providerLabel: formatOrderProviderLabel(providerId),
      products,
    });
  }

  return result;
}

export function formatShipmentMethodLabel(method?: string | null): string {
  const normalized = normalizeShippingMethod(method);
  if (normalized === "estafeta") return "Estafeta";
  if (normalized === "paqueteexpress") return "Paquete Express";
  if (normalized === "envioleon") return "Envío León";
  if (normalized === "digital") return "Entrega digital";
  if (normalized === "sucursal") return "Recoger en sucursal";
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

  const shipments = data.shipments ?? [];
  if (shipments.length === 0) return false;

  return shipments.every((shipment) => isPickupShipment(shipment));
}

export function isHomeDeliveryOrder(data: SalesByUserI | null): boolean {
  return !isPickupOrder(data);
}

export type OrderDetailMode =
  | "delivered"
  | "pickup"
  | "cancelled"
  | "in_progress";

export function canViewOrderDetails(historyCompra: HistoryComprasI): boolean {
  const products = historyCompra.products || [];
  if (products.length === 0) return false;

  // Pedido pagado o cancelado: permitir ver detalle (aunque envíos sigan en proceso).
  const orderStatus = String(historyCompra.orderStatus ?? "").toLowerCase();
  if (orderStatus === "paid" || orderStatus === "cancelled") {
    return true;
  }

  return products.every((item) =>
    DETAIL_ELIGIBLE_PRODUCT_STATUSES.has(
      String(item.statusShip ?? "").toLowerCase(),
    ),
  );
}

export function resolveOrderDetailMode(
  data: SalesByUserI | null,
): OrderDetailMode | null {
  if (!data || getOrderSalesCount(data) === 0) return null;

  const shipmentStatuses = (data.shipments ?? []).map((s) =>
    String(s.status ?? "").toLowerCase(),
  );

  if (
    String(data.status).toLowerCase() === "cancelled" ||
    shipmentStatuses.some((status) => status === "cancelado")
  ) {
    return "cancelled";
  }

  if (String(data.status).toLowerCase() !== "paid") {
    return null;
  }

  // Pagado sin shipments aún (o sincronización pendiente): mostrar detalle.
  if (shipmentStatuses.length === 0) {
    return "in_progress";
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

  // Pagado con envíos en proceso / parciales.
  return "in_progress";
}

export type SaleDeliveryKind = "home" | "pickup" | "digital" | "unknown";

export type SaleDeliveryInfo = {
  kind: SaleDeliveryKind;
  typeLabel: string;
  detailLabel: string;
  shipmentId: number | null;
  anchorId: string | null;
};

export type HeroDeliveryChip = {
  kind: SaleDeliveryKind;
  label: string;
  count: number;
};

export type OrderHeroContent = {
  label: string;
  subtitle: string;
  chips: HeroDeliveryChip[];
  isMixed: boolean;
};

function resolveSaleShipmentId(
  data: SalesByUserI,
  sale: SalesByUserI["sales"][number],
  saleIndex: number,
): number | null {
  const shipments = [...(data.shipments ?? [])].sort(
    (a, b) => Number(a.idShipment) - Number(b.idShipment),
  );
  const hasLinkedShipmentIds = (data.sales ?? []).some(
    (item) => item.shipmentId != null && Number(item.shipmentId) > 0,
  );

  let shipmentId = Number(sale.shipmentId ?? 0);
  if (!shipmentId && !hasLinkedShipmentIds && shipments[saleIndex]) {
    shipmentId = Number(shipments[saleIndex].idShipment);
  }

  return shipmentId > 0 ? shipmentId : null;
}

function classifyShipmentKind(
  shipment: SalesByUserI["shipments"][number],
): SaleDeliveryKind {
  if (isDigitalShipment(shipment)) return "digital";
  if (isPickupShipment(shipment)) return "pickup";
  if (isHomeDeliveryShipment(shipment)) return "home";
  return "unknown";
}

function buildSaleDeliveryInfo(
  data: SalesByUserI,
  sale: SalesByUserI["sales"][number],
  saleIndex: number,
): SaleDeliveryInfo {
  const shipmentId = resolveSaleShipmentId(data, sale, saleIndex);
  const shipment = shipmentId
    ? data.shipments?.find((item) => Number(item.idShipment) === shipmentId)
    : null;

  if (!shipment) {
    return {
      kind: "unknown",
      typeLabel: "Entrega",
      detailLabel: "Consulta el detalle del pedido",
      shipmentId: null,
      anchorId: null,
    };
  }

  const kind = classifyShipmentKind(shipment);
  const anchorId = `delivery-shipment-${shipmentId}`;

  if (kind === "digital") {
    const email = getOrderCustomerEmail(data);
    return {
      kind,
      typeLabel: "Entrega digital",
      detailLabel: email ?? "Licencia por correo electrónico",
      shipmentId,
      anchorId,
    };
  }

  if (kind === "pickup") {
    const branchName = resolveShipmentBranchDisplayName(shipment);
    return {
      kind,
      typeLabel: "Recoger en sucursal",
      detailLabel: branchName,
      shipmentId,
      anchorId,
    };
  }

  if (kind === "home") {
    const method = formatShipmentMethodLabel(shipment.shipping_method);
    const address = shipment.addresses;
    const cityLine = address
      ? [address.city, address.postalCode ? `CP ${address.postalCode}` : ""]
          .filter(Boolean)
          .join(" · ")
      : "";
    const detailParts = [method, cityLine].filter(Boolean);

    return {
      kind,
      typeLabel: "Envío a domicilio",
      detailLabel: detailParts.join(" · ") || "Dirección registrada",
      shipmentId,
      anchorId,
    };
  }

  return {
    kind: "unknown",
    typeLabel: "Entrega",
    detailLabel: "Consulta el detalle del pedido",
    shipmentId,
    anchorId,
  };
}

export function getSaleDeliveryInfo(
  data: SalesByUserI | null,
  sale: SalesByUserI["sales"][number],
  saleIndex = 0,
): SaleDeliveryInfo {
  if (!data) {
    return {
      kind: "unknown",
      typeLabel: "Entrega",
      detailLabel: "Consulta el detalle del pedido",
      shipmentId: null,
      anchorId: null,
    };
  }

  return buildSaleDeliveryInfo(data, sale, saleIndex);
}

function buildSaleDeliveryInfoFromGroupingRow(
  data: SalesByUserI,
  row: SaleGroupingRow,
  index: number,
): SaleDeliveryInfo {
  const saleOnPage = data.sales?.find(
    (sale) => Number(sale.idSale) === Number(row.idSale),
  );
  if (saleOnPage) {
    return buildSaleDeliveryInfo(data, saleOnPage, index);
  }

  return buildSaleDeliveryInfo(
    data,
    {
      idSale: row.idSale,
      shipmentId: row.shipmentId,
      productId: row.productId,
      quantity: row.quantity,
    } as SalesByUserI["sales"][number],
    index,
  );
}

export function getOrderHeroContent(
  data: SalesByUserI | null,
  mode: OrderDetailMode,
  summary: OrderDeliverySummary,
): OrderHeroContent {
  const header = getOrderDetailHeader(mode, {
    isMixed: summary.isMixed,
    hasDigital: summary.hasDigital,
    hasPickup: summary.hasPickup,
    hasHomeDelivery: summary.hasHomeDelivery,
  });

  if (!data || getOrderSalesCount(data) === 0) {
    return {
      label: header.label,
      subtitle: header.subtitle,
      chips: [],
      isMixed: summary.isMixed,
    };
  }

  const groupingRows = getSaleGroupingRows(data);
  const kindCounts: Record<SaleDeliveryKind, number> = {
    home: 0,
    pickup: 0,
    digital: 0,
    unknown: 0,
  };

  groupingRows.forEach((row, index) => {
    const info = buildSaleDeliveryInfoFromGroupingRow(data, row, index);
    kindCounts[info.kind] += 1;
  });

  const chips: HeroDeliveryChip[] = [];
  if (kindCounts.home > 0) {
    chips.push({
      kind: "home",
      label: kindCounts.home === 1 ? "1 envío a domicilio" : `${kindCounts.home} envíos a domicilio`,
      count: kindCounts.home,
    });
  }
  if (kindCounts.pickup > 0) {
    chips.push({
      kind: "pickup",
      label:
        kindCounts.pickup === 1
          ? "1 recogida en sucursal"
          : `${kindCounts.pickup} recogidas en sucursal`,
      count: kindCounts.pickup,
    });
  }
  if (kindCounts.digital > 0) {
    chips.push({
      kind: "digital",
      label:
        kindCounts.digital === 1
          ? "1 entrega digital"
          : `${kindCounts.digital} entregas digitales`,
      count: kindCounts.digital,
    });
  }

  const productsCount = getOrderSalesCount(data);
  let subtitle = header.subtitle;

  if (mode === "cancelled" || mode === "in_progress") {
    subtitle = header.subtitle;
  } else if (summary.isMixed) {
    subtitle = `${productsCount} producto${productsCount !== 1 ? "s" : ""} con entrega mixta. Revisa abajo cómo llegó cada uno.`;
  } else if (productsCount === 1) {
    const onlyInfo = groupingRows[0]
      ? buildSaleDeliveryInfoFromGroupingRow(data, groupingRows[0], 0)
      : null;
    if (onlyInfo?.kind === "pickup") {
      subtitle = `Recogido en ${onlyInfo.detailLabel}`;
    } else if (onlyInfo?.kind === "home") {
      subtitle = `Enviado a domicilio · ${onlyInfo.detailLabel}`;
    } else if (onlyInfo?.kind === "digital") {
      subtitle = "Licencia enviada por correo electrónico";
    }
  } else if (productsCount > 1 && chips.length === 1) {
    const chip = chips[0];
    if (chip.kind === "pickup") {
      const locations = getOrderPickupLocations(data);
      const branchHint =
        locations.length === 1
          ? ` en ${locations[0].branchName}`
          : locations.length > 1
            ? ` en ${locations.length} sucursales`
            : "";
      subtitle = `${productsCount} productos recogidos${branchHint}`;
    } else if (chip.kind === "home") {
      const addresses = getOrderDeliveryAddresses(data);
      const addressHint =
        addresses.length === 1
          ? ` · ${formatShipmentMethodLabel(addresses[0].shippingMethod) || "Domicilio"}`
          : addresses.length > 1
            ? ` · ${addresses.length} direcciones`
            : "";
      subtitle = `${productsCount} productos enviados a domicilio${addressHint}`;
    } else if (chip.kind === "digital") {
      subtitle = `${productsCount} licencias digitales por correo`;
    }
  }

  return {
    label: header.label,
    subtitle,
    chips,
    isMixed: summary.isMixed,
  };
}

export function scrollToDeliveryAnchor(
  anchorId: string | null,
  highlightClassName?: string,
): void {
  if (!anchorId || typeof document === "undefined") return;
  const el = document.getElementById(anchorId);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (!highlightClassName) return;
  el.classList.add(highlightClassName);
  window.setTimeout(() => el.classList.remove(highlightClassName), 1600);
}

export function getOrderDetailHeader(
  mode: OrderDetailMode,
  options?: { isMixed?: boolean; hasDigital?: boolean; hasPickup?: boolean; hasHomeDelivery?: boolean },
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

  if (mode === "in_progress") {
    return {
      label: "Pedido en proceso",
      subtitle: "Tu compra está en preparación o en camino",
    };
  }

  if (
    options?.hasDigital &&
    !options?.hasPickup &&
    !options?.hasHomeDelivery
  ) {
    return {
      label: "Pedido completado",
      subtitle: "Entrega digital (clave por correo)",
    };
  }

  if (mode === "pickup" && !options?.hasDigital) {
    return {
      label: "Pedido completado",
      subtitle: "Recogido en sucursal PCInbox",
    };
  }

  if (options?.isMixed) {
    const parts: string[] = [];
    if (options.hasHomeDelivery) parts.push("domicilio");
    if (options.hasPickup) parts.push("sucursal");
    if (options.hasDigital) parts.push("entrega digital");
    return {
      label: "Pedido completado",
      subtitle:
        parts.length > 1
          ? `Entrega mixta: ${parts.join(" + ")}`
          : "Entrega completada",
    };
  }

  if (options?.hasDigital) {
    return {
      label: "Pedido completado",
      subtitle: "Incluye entrega digital por correo",
    };
  }

  return {
    label: "Pedido completado",
    subtitle: "Entregado exitosamente",
  };
}

export function formatOrderDateTime(
  value?: string | Date | null,
): string | null {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function toValidIsoTimestamp(
  value?: string | Date | null,
): string | null {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

const DELIVERY_DATE_STATUSES = new Set([
  "entregado",
  "disponible",
  "completada",
  "completado",
]);

const CANCEL_DATE_STATUSES = new Set(["cancelado"]);

export function isDeliveryDateStatus(status?: string | null): boolean {
  return DELIVERY_DATE_STATUSES.has(String(status ?? "").trim().toLowerCase());
}

export function isCancelDateStatus(status?: string | null): boolean {
  return CANCEL_DATE_STATUSES.has(String(status ?? "").trim().toLowerCase());
}

export function getShipmentStatusChangedAt(
  shipment?: SalesByUserI["shipments"][number] | null,
): string | null {
  return toValidIsoTimestamp(shipment?.statusChangedAt ?? null);
}

/** Fecha de entrega de un envío solo si su estatus ya es de entrega. */
export function getShipmentDeliveryTimestamp(
  data: SalesByUserI | null,
  idShipment: number | null | undefined,
  options?: { forCancel?: boolean },
): string | null {
  const shipment = findShipmentById(data, idShipment);
  if (!shipment) return null;

  const status = String(shipment.status ?? "").toLowerCase();
  if (options?.forCancel) {
    if (!isCancelDateStatus(status)) return null;
  } else if (!isDeliveryDateStatus(status)) {
    return null;
  }

  const fromShipment = getShipmentStatusChangedAt(shipment);
  if (fromShipment) return fromShipment;

  if (!data?.sales?.length || idShipment == null) return null;
  const shipmentId = Number(idShipment);
  const timestamps = data.sales
    .filter((sale) => Number(sale.shipmentId) === shipmentId)
    .map((sale) => toValidIsoTimestamp(sale.statusChangedAt ?? null))
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getTime())
    .filter((value) => !Number.isNaN(value));

  if (timestamps.length === 0) return null;
  return new Date(Math.max(...timestamps)).toISOString();
}

export function findShipmentForSale(
  data: SalesByUserI | null,
  sale: { shipmentId?: number | null } | null | undefined,
): SalesByUserI["shipments"][number] | null {
  if (!data?.shipments?.length || sale?.shipmentId == null) return null;
  const shipmentId = Number(sale.shipmentId);
  if (!Number.isFinite(shipmentId) || shipmentId <= 0) return null;
  return (
    data.shipments.find((item) => Number(item.idShipment) === shipmentId) ??
    null
  );
}

/** Fecha de entrega del producto solo si el envío/línea ya está entregado. */
export function getSaleStatusChangedAt(
  data: SalesByUserI | null,
  sale:
    | {
        shipmentId?: number | null;
        statusChangedAt?: string | Date | null;
        shipStatus?: string | null;
      }
    | null
    | undefined,
  options?: { forCancel?: boolean },
): string | null {
  const shipment = findShipmentForSale(data, sale);
  const status =
    shipment?.status ??
    sale?.shipStatus ??
    null;

  if (options?.forCancel) {
    if (!isCancelDateStatus(status)) return null;
  } else if (!isDeliveryDateStatus(status)) {
    return null;
  }

  const fromSale = toValidIsoTimestamp(sale?.statusChangedAt ?? null);
  if (fromSale) return fromSale;
  return getShipmentStatusChangedAt(shipment);
}

export function findShipmentById(
  data: SalesByUserI | null,
  idShipment: number | null | undefined,
): SalesByUserI["shipments"][number] | null {
  if (!data?.shipments?.length || idShipment == null) return null;
  const shipmentId = Number(idShipment);
  if (!Number.isFinite(shipmentId) || shipmentId <= 0) return null;
  return (
    data.shipments.find((item) => Number(item.idShipment) === shipmentId) ??
    null
  );
}

/** Fecha de entrega/cancelación a nivel pedido solo con estatus correspondientes. */
export function getOrderDeliveryTimestamp(
  data: SalesByUserI | null,
  options?: { isCancelled?: boolean },
): string | null {
  if (!data) return null;

  const shipmentTimestamps = (data.shipments ?? [])
    .filter((item) =>
      options?.isCancelled
        ? isCancelDateStatus(item.status)
        : isDeliveryDateStatus(item.status),
    )
    .map((item) => getShipmentStatusChangedAt(item))
    .filter((value): value is string => Boolean(value));

  const saleTimestamps = (data.sales ?? [])
    .map((item) =>
      getSaleStatusChangedAt(data, item, { forCancel: options?.isCancelled }),
    )
    .filter((value): value is string => Boolean(value));

  const timestamps = [...shipmentTimestamps, ...saleTimestamps]
    .map((value) => new Date(value).getTime())
    .filter((value) => !Number.isNaN(value));

  if (timestamps.length > 0) {
    return new Date(Math.max(...timestamps)).toISOString();
  }

  if (options?.isCancelled) {
    return toValidIsoTimestamp(data.updatedAt);
  }

  return null;
}
