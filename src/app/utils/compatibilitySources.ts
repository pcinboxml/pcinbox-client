import type ProductI from "../interfaces/products/product.interface";
import type { CatalogCategory } from "./componentCompatibility";

let cartSnapshot: ProductI[] = [];
let categoriesSnapshot: CatalogCategory[] = [];

/** Sincronizado desde GlobalProvider para preflight sin pasar props en cada click. */
export function syncCompatibilitySources(
  cart: ProductI[] | null | undefined,
  categories: CatalogCategory[] | null | undefined,
) {
  cartSnapshot = Array.isArray(cart) ? cart : [];
  categoriesSnapshot = Array.isArray(categories) ? categories : [];
}

export function getCompatibilitySources() {
  return {
    cart: cartSnapshot,
    categories: categoriesSnapshot,
  };
}
