import ProductI from "../interfaces/products/product.interface";
import {
  CartLineRef,
  ProductCheckoutSnapshot,
  normalizeStoreId,
  snapshotLineKey,
  toCartLineRef,
  toCheckoutSnapshot,
} from "./checkoutStorage";

export type DeliveryGroup = {
  providerId: string;
  storeId: number | null;
};

export function deliveryGroupKey(group: DeliveryGroup): string {
  return `${group.storeId ?? "null"}-${group.providerId}`;
}

/** Alias alineado con opciones-entrega y borrador del servidor. */
export function deliveryGroupKeyFromProduct(
  product: Pick<ProductI, "providerId" | "storeId">,
): string {
  return deliveryGroupKey(getDeliveryGroup(product));
}

export function getDeliveryGroup(
  product: Pick<ProductI, "providerId" | "storeId">,
): DeliveryGroup {
  return {
    providerId: String(product.providerId ?? ""),
    storeId: normalizeStoreId(product.storeId),
  };
}

export function getUniqueDeliveryGroups(products: ProductI[]): DeliveryGroup[] {
  const map = new Map<string, DeliveryGroup>();
  for (const product of products) {
    const group = getDeliveryGroup(product);
    map.set(deliveryGroupKey(group), group);
  }
  return Array.from(map.values());
}

export function snapshotToDeliveryGroups(
  snapshot: ProductCheckoutSnapshot[],
): DeliveryGroup[] {
  const map = new Map<string, DeliveryGroup>();
  for (const line of snapshot) {
    const group: DeliveryGroup = {
      providerId: String(line.providerId ?? ""),
      storeId: normalizeStoreId(line.storeId),
    };
    map.set(deliveryGroupKey(group), group);
  }
  return Array.from(map.values());
}

export function hasCartLinesChanged(
  previous: ProductCheckoutSnapshot[],
  current: ProductI[],
): boolean {
  const prevMap = new Map<string, ProductCheckoutSnapshot>();
  previous.forEach((p) => prevMap.set(snapshotLineKey(p), p));

  const currentLines = toCheckoutSnapshot(current);

  if (currentLines.length !== previous.length) return true;

  return currentLines.some((line) => {
    const prev = prevMap.get(snapshotLineKey(line));
    if (!prev) return true;
    return Number(prev.quantity) !== Number(line.quantity);
  });
}

/**
 * Requiere reconfigurar entrega cuando el carrito introduce combinaciones
 * proveedor+sucursal que no existían en el snapshot (p. ej. otro proveedor u otra sucursal).
 * Si el producto nuevo comparte proveedor y sucursal con los existentes, no aplica.
 */
export function snapshotToConfiguredGroupKeys(
  snapshot: ProductCheckoutSnapshot[],
): Set<string> {
  return new Set(snapshotToDeliveryGroups(snapshot).map(deliveryGroupKey));
}

export function parseDeliveryGroupKey(key: string): DeliveryGroup {
  const separatorIndex = key.indexOf("-");
  if (separatorIndex < 0) {
    return { storeId: null, providerId: key };
  }

  const storePart = key.slice(0, separatorIndex);
  const providerPart = key.slice(separatorIndex + 1);

  return {
    storeId:
      storePart === "null" || storePart === ""
        ? null
        : normalizeStoreId(storePart),
    providerId: providerPart,
  };
}

/** Misma sucursal+proveedor aunque la clave venga con formatos distintos (null vs id). */
export function isGroupCoveredByConfigured(
  group: DeliveryGroup,
  configuredKeys: Iterable<string>,
): boolean {
  const configuredList = [...configuredKeys];
  if (!configuredList.length) return false;

  const groupKey = deliveryGroupKey(group);
  if (configuredList.includes(groupKey)) return true;

  for (const cfgKey of configuredList) {
    const cfg = parseDeliveryGroupKey(cfgKey);
    if (cfg.providerId !== group.providerId) continue;

    const sameStore =
      cfg.storeId === group.storeId ||
      (cfg.storeId != null &&
        group.storeId != null &&
        Number(cfg.storeId) === Number(group.storeId));

    if (sameStore) return true;
  }

  // Producto sin sucursal explícita pero el proveedor ya tiene un solo grupo configurado
  if (group.storeId == null) {
    const providerConfigs = configuredList
      .map(parseDeliveryGroupKey)
      .filter((cfg) => cfg.providerId === group.providerId);
    if (providerConfigs.length === 1) return true;
  }

  return false;
}

export function getUnconfiguredDeliveryGroupKeys(
  products: ProductI[],
  configuredKeys: Iterable<string>,
): string[] {
  const configured = [...configuredKeys];
  if (!products.length || !configured.length) return [];

  return getUniqueDeliveryGroups(products)
    .filter((group) => !isGroupCoveredByConfigured(group, configured))
    .map(deliveryGroupKey);
}

export function requiresDeliveryReconfiguration(
  previousSnapshot: ProductCheckoutSnapshot[],
  currentProducts: ProductI[],
): boolean {
  if (!previousSnapshot.length || !currentProducts.length) return false;

  const previousGroups = snapshotToDeliveryGroups(previousSnapshot);
  const currentGroups = getUniqueDeliveryGroups(currentProducts);

  const previousKeys = new Set(previousGroups.map(deliveryGroupKey));

  return currentGroups.some(
    (group) => !previousKeys.has(deliveryGroupKey(group)),
  );
}

export type CheckoutProceedResult = {
  canProceed: boolean;
  needsDeliveryWarning: boolean;
  cartChanged: boolean;
};

/** Valida si puede avanzar desde confirmar productos hacia opciones de entrega. */
export function evaluateCheckoutProceed(
  previousSnapshot: ProductCheckoutSnapshot[],
  currentProducts: ProductI[],
): CheckoutProceedResult {
  const cartChanged = hasCartLinesChanged(previousSnapshot, currentProducts);
  const needsDeliveryWarning = requiresDeliveryReconfiguration(
    previousSnapshot,
    currentProducts,
  );

  return {
    canProceed: true,
    needsDeliveryWarning,
    cartChanged,
  };
}

export function normalizeSnapshotFromLegacy(
  raw: ProductCheckoutSnapshot[] | { id: number; quantity: number; storeId: number | null }[],
): ProductCheckoutSnapshot[] {
  return (raw || []).map((item: any) => ({
    idProduct: item.idProduct ?? item.id,
    quantity: Number(item.quantity) || 1,
    storeId: normalizeStoreId(item.storeId),
    providerId: item.providerId ?? null,
  }));
}

export function productsMatchSnapshot(
  products: ProductI[],
  snapshot: ProductCheckoutSnapshot[],
): boolean {
  return !hasCartLinesChanged(snapshot, products);
}

export { toCartLineRef, toCheckoutSnapshot };
