/** Producto visible en coincidencias del buscador global. */
export function isActiveCatalogSearchHit(product: {
  active?: number | string | null;
  stock?: number | string | null;
}): boolean {
  const activeRaw = product.active;
  const activeOk =
    activeRaw == null || activeRaw === ""
      ? true
      : Number(activeRaw) === 1;
  return activeOk && Number(product.stock) > 0;
}
