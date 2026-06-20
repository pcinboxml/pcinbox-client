import ProductI from "../interfaces/products/product.interface";
import { CartSummary, EMPTY_CART_SUMMARY, parseCartSummary } from "./cartSummary";
import { CHECKOUT_STORAGE_KEYS, safeParseJson } from "./checkoutStorage";
import type { CartLineRef } from "./checkoutSanitize";
import { normalizeProductsFromApi } from "./jsonSafe";

export function applyServerCartPayload(
  payload: unknown,
  setDataCart: (items: ProductI[]) => void,
  setCartSummary: (summary: CartSummary) => void,
): ProductI[] {
  const items = normalizeProductsFromApi(
    Array.isArray((payload as { data?: unknown })?.data)
      ? ((payload as { data: ProductI[] }).data ?? [])
      : [],
  );

  setDataCart(items);
  setCartSummary(parseCartSummary(payload));

  // Con sesión activa el carrito vive en el servidor — no replicar refs en localStorage
  // (evita re-merge en cada refresh vía addProductFromStorage).

  return items;
}

/** Limpia refs locales de carrito (mirror obsoleto + legacy guest). */
export function clearLocalCartRefs(): void {
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART);
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
}

/**
 * Solo refs pendientes de merge único (carrito guest pre-login).
 * NO lee dataCartStorage — ese mirror ya no debe re-fusionarse con el servidor.
 */
export function readPendingLocalCartRefs(): CartLineRef[] {
  if (typeof window === "undefined") return [];

  const legacy = localStorage.getItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
  if (!legacy) return [];

  const parsed = safeParseJson<unknown>(legacy, []);
  if (!Array.isArray(parsed) || parsed.length === 0) return [];

  return parsed
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const idProduct = row.idProduct;
      if (idProduct == null || idProduct === "") return null;

      return {
        idProduct: String(idProduct),
        quantity: Number(row.quantity) || 1,
        storeId:
          row.storeId == null || row.storeId === "" || row.storeId === "null"
            ? null
            : Number(row.storeId),
        providerId:
          row.providerId != null ? String(row.providerId) : null,
      } satisfies CartLineRef;
    })
    .filter(Boolean) as CartLineRef[];
}

export function clearPendingLocalCartRefs(): void {
  localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
}

export function resetCartSummary(setCartSummary: (s: CartSummary) => void) {
  setCartSummary(EMPTY_CART_SUMMARY);
}
