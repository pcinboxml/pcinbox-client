import ProductI from "../interfaces/products/product.interface";
import { DIGITAL_SHIPPING_METHOD, isDigitalOnlyGroup } from "./digitalLicense";
import {
  deliveryGroupKeyFromProduct,
  getUniqueDeliveryGroups,
  deliveryGroupKey,
} from "./checkoutValidation";

/** Método de envío considerado “configurado” (no vacío). */
export function isConfiguredShippingMethod(
  method: string | null | undefined,
): boolean {
  const value = String(method ?? "").trim().toLowerCase();
  return value.length > 0 && value !== "undefined" && value !== "null";
}

/**
 * Autocompleta SOLO grupos 100% licencia digital con método `digital`.
 * No aplica a hardware ni a grupos mixtos: esos deben configurar entrega normal.
 */
export function buildAutoDigitalShippingSelections(
  products: ProductI[] | null | undefined,
  currentSelections: Record<string, string>,
): { nextSelections: Record<string, string>; changed: boolean; autoKeys: string[] } {
  if (!products?.length) {
    return { nextSelections: currentSelections, changed: false, autoKeys: [] };
  }

  const groups = getUniqueDeliveryGroups(products);
  const productsByKey = new Map<string, ProductI[]>();

  for (const product of products) {
    const key = deliveryGroupKeyFromProduct(product);
    const list = productsByKey.get(key) ?? [];
    list.push(product);
    productsByKey.set(key, list);
  }

  const nextSelections = { ...currentSelections };
  const autoKeys: string[] = [];
  let changed = false;

  for (const group of groups) {
    const key = deliveryGroupKey(group);
    const groupProducts = productsByKey.get(key) ?? [];
    if (!isDigitalOnlyGroup(groupProducts)) continue;

    if (nextSelections[key] !== DIGITAL_SHIPPING_METHOD) {
      nextSelections[key] = DIGITAL_SHIPPING_METHOD;
      changed = true;
      autoKeys.push(key);
    }
  }

  return { nextSelections, changed, autoKeys };
}

export function buildReconfigWarningSignature(state: {
  unconfiguredKeys?: string[];
  invalidShippingKeys?: string[];
  needsWarning?: boolean;
}): string {
  if (!state.needsWarning) return "";

  const parts = [
    ...(state.unconfiguredKeys ?? []),
    ...(state.invalidShippingKeys ?? []).map((k) => `invalid:${k}`),
  ]
    .map(String)
    .sort();

  return parts.length ? parts.join("|") : "delivery-warning";
}
