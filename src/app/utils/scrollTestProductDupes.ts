/**
 * TEMP — rama reset-scroll: duplica productos para probar paginación/scroll.
 * Cuando el usuario lo indique: borrar este archivo y sus imports.
 */
export const SCROLL_TEST_PRODUCT_DUPES_ENABLED = true;

/** Cuántas copias del listado (incluye el original = 1). */
export const SCROLL_TEST_PRODUCT_DUPES_TIMES = 10;

type WithProductId = {
  idProduct?: number | string;
  name?: string;
};

/**
 * Devuelve el listado repetido N veces con idProduct únicos
 * para que React/paginación no colisionen.
 */
export function duplicateProductsForScrollTest<T extends WithProductId>(
  products: T[] | null | undefined,
): T[] {
  if (!SCROLL_TEST_PRODUCT_DUPES_ENABLED) return products ?? [];
  if (!Array.isArray(products) || products.length === 0) return products ?? [];

  const times = Math.max(1, SCROLL_TEST_PRODUCT_DUPES_TIMES);
  const out: T[] = [];

  for (let copy = 0; copy < times; copy += 1) {
    for (const product of products) {
      const baseId = product.idProduct;
      const nextId =
        typeof baseId === "number" && Number.isFinite(baseId)
          ? baseId + copy * 1_000_000
          : `${baseId ?? "p"}__scrollDup${copy}`;

      out.push({
        ...product,
        idProduct: nextId as T["idProduct"],
        name:
          copy === 0
            ? product.name
            : `${product.name ?? "Producto"} (copia ${copy + 1})`,
      });
    }
  }

  return out;
}
