import ProductI from "../interfaces/products/product.interface";
import { getCartLineKey, type CartLineRef } from "./cartLineHelpers";

const ADDED_ORDER_KEY = "pcinbox-client-cart-added-order";

/** Línea recién agregada: debe quedar al final aunque el servidor la devuelva en otro sitio. */
let pendingNewestKey: string | null = null;

function readOrder(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(sessionStorage.getItem(ADDED_ORDER_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.map((key) => String(key || "")).filter(Boolean);
  } catch {
    return [];
  }
}

function writeOrder(keys: string[]) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ADDED_ORDER_KEY, JSON.stringify(keys));
}

export function rememberNewestCartLine(
  product: Pick<ProductI, "idProduct" | "storeId"> | CartLineRef,
) {
  pendingNewestKey = getCartLineKey(product);
}

/**
 * Conserva el orden ya conocido y agrega al final las líneas nuevas.
 * La primera carga toma el orden que ya trae el carrito.
 */
export function syncCartAddedOrder(items: CartLineRef[]): string[] {
  const presentKeys = items.map((item) => getCartLineKey(item));
  const present = new Set(presentKeys);
  const newest =
    pendingNewestKey && present.has(pendingNewestKey) ? pendingNewestKey : null;
  pendingNewestKey = null;

  let kept = readOrder().filter((key) => present.has(key));
  if (kept.length === 0) {
    kept = presentKeys.filter((key) => key !== newest);
  }
  const known = new Set(kept);
  const missing = presentKeys.filter((key) => !known.has(key) && key !== newest);
  const next = newest ? [...kept, ...missing, newest] : [...kept, ...missing];
  writeOrder(next);
  return next;
}

function sortByOrder(items: ProductI[], order: string[]): ProductI[] {
  if (order.length === 0 || items.length < 2) return items;
  const rank = new Map(order.map((key, index) => [key, index]));
  return [...items].sort((left, right) => {
    const leftRank = rank.get(getCartLineKey(left));
    const rightRank = rank.get(getCartLineKey(right));
    if (leftRank == null && rightRank == null) return 0;
    if (leftRank == null) return 1;
    if (rightRank == null) return -1;
    return leftRank - rightRank;
  });
}

/** Actualiza el orden guardado y devuelve el carrito completo en ese orden. */
export function orderCartItems(items: ProductI[]): ProductI[] {
  return sortByOrder(items, syncCartAddedOrder(items));
}

/** Reordena sin borrar líneas que no vienen en esta lista (compra inmediata). */
export function sortProductsByAddedOrder(items: ProductI[]): ProductI[] {
  return sortByOrder(items, readOrder());
}
