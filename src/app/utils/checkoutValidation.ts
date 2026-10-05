import ProductI from "../interfaces/products/product.interface";
import {
  isDigitalLicenseProduct,
  DIGITAL_DELIVERY_GROUP_SUFFIX,
} from "./digitalLicense";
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
  isDigital?: boolean;
};

type DeliveryGroupProductInput = {
  providerId?: string | number | null;
  storeId?: unknown;
  licenseType?: string | null;
};

export function deliveryGroupKey(group: DeliveryGroup): string {
  const base = `${group.storeId ?? "null"}-${group.providerId}`;
  if (group.isDigital) {
    return `${base}${DIGITAL_DELIVERY_GROUP_SUFFIX}`;
  }
  return base;
}

/** Clave de grupo: licencias digitales van en bloque aparte (`-digital`). */
export function deliveryGroupKeyFromProduct(
  product: DeliveryGroupProductInput,
): string {
  return deliveryGroupKey(getDeliveryGroup(product));
}

/**
 * Clave canónica de un bloque en opciones-entrega.
 * Usar SIEMPRE esto (o deliveryGroupKeyFromProduct) — nunca armar `storeId-providerId` a mano.
 */
export function resolveGroupedProductKey(group: {
  groupKey?: string;
  storeId?: unknown;
  providerId?: string | number | null;
  products?: DeliveryGroupProductInput[];
}): string {
  if (group.groupKey) return group.groupKey;

  const first = group.products?.[0];
  if (first) return deliveryGroupKeyFromProduct(first);

  return deliveryGroupKey(
    getDeliveryGroup({
      providerId: group.providerId,
      storeId: group.storeId,
    }),
  );
}

export function getDeliveryGroup(
  product: DeliveryGroupProductInput,
): DeliveryGroup {
  return {
    providerId: String(product.providerId ?? ""),
    storeId: normalizeStoreId(product.storeId),
    isDigital: isDigitalLicenseProduct({
      licenseType: product.licenseType as ProductI["licenseType"],
    }),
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
    const group = getDeliveryGroup({
      providerId: line.providerId,
      storeId: line.storeId,
      licenseType: line.licenseType ?? null,
    });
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
  return new Set(
    snapshot.map((line) =>
      deliveryGroupKeyFromProduct({
        providerId: line.providerId,
        storeId: line.storeId,
        licenseType: line.licenseType ?? null,
      }),
    ),
  );
}

export function parseDeliveryGroupKey(key: string): DeliveryGroup {
  let baseKey = key;
  let isDigital = false;

  if (key.endsWith(DIGITAL_DELIVERY_GROUP_SUFFIX)) {
    isDigital = true;
    baseKey = key.slice(0, -DIGITAL_DELIVERY_GROUP_SUFFIX.length);
  }

  const separatorIndex = baseKey.indexOf("-");
  if (separatorIndex < 0) {
    return { storeId: null, providerId: baseKey, isDigital };
  }

  const storePart = baseKey.slice(0, separatorIndex);
  const providerPart = baseKey.slice(separatorIndex + 1);

  return {
    storeId:
      storePart === "null" || storePart === ""
        ? null
        : normalizeStoreId(storePart),
    providerId: providerPart,
    isDigital,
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
    if (Boolean(cfg.isDigital) !== Boolean(group.isDigital)) continue;

    const sameStore =
      cfg.storeId === group.storeId ||
      (cfg.storeId != null &&
        group.storeId != null &&
        Number(cfg.storeId) === Number(group.storeId));

    if (sameStore) return true;
  }

  if (group.storeId == null) {
    const providerConfigs = configuredList
      .map(parseDeliveryGroupKey)
      .filter(
        (cfg) =>
          cfg.providerId === group.providerId &&
          Boolean(cfg.isDigital) === Boolean(group.isDigital),
      );
    if (providerConfigs.length === 1) return true;
  }

  return false;
}

/** La clave de draft/UI sigue aplicando a algún producto del carrito actual. */
export function deliverySelectionKeyMatchesProducts(
  key: string,
  products: ProductI[],
): boolean {
  if (!key || !products.length) return false;

  for (const product of products) {
    if (isGroupCoveredByConfigured(getDeliveryGroup(product), [key])) {
      return true;
    }
  }

  return false;
}

/** Quita grupos de envío que ya no tienen productos (p. ej. tras eliminar una línea). */
export function retainDeliveryRecordsForProducts<T>(
  record: Record<string, T> | null | undefined,
  products: ProductI[] | null | undefined,
): Record<string, T> {
  if (!record) return {};
  if (!products?.length) return {};

  const next: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value == null) continue;
    if (!deliverySelectionKeyMatchesProducts(key, products)) continue;
    next[key] = value;
  }
  return next;
}

export function getUnconfiguredDeliveryGroupKeys(
  products: ProductI[],
  configuredKeys: Iterable<string>,
): string[] {
  const configured = [...configuredKeys];
  if (!products.length || !configured.length) return [];

  const keys = new Set<string>();
  for (const product of products) {
    keys.add(deliveryGroupKeyFromProduct(product));
  }

  return [...keys].filter(
    (key) => !isGroupCoveredByConfigured(parseDeliveryGroupKey(key), configured),
  );
}

export function requiresDeliveryReconfiguration(
  previousSnapshot: ProductCheckoutSnapshot[],
  currentProducts: ProductI[],
): boolean {
  if (!previousSnapshot.length || !currentProducts.length) return false;

  const previousKeys = new Set(
    previousSnapshot.map((line) =>
      deliveryGroupKeyFromProduct({
        providerId: line.providerId,
        storeId: line.storeId,
        licenseType: line.licenseType ?? null,
      }),
    ),
  );

  const currentKeys = new Set(
    currentProducts.map((product) => deliveryGroupKeyFromProduct(product)),
  );

  for (const key of currentKeys) {
    if (!previousKeys.has(key)) return true;
  }

  return false;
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
    licenseType: item.licenseType ?? null,
  }));
}

export function productsMatchSnapshot(
  products: ProductI[],
  snapshot: ProductCheckoutSnapshot[],
): boolean {
  return !hasCartLinesChanged(snapshot, products);
}

export { toCartLineRef, toCheckoutSnapshot };
