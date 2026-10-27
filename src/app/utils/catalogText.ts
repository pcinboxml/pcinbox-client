import { normalizeCaracteristicasRows } from "./memoryTypeFilters";

type CatalogFields = {
  caracteristicas?: unknown;
  name?: string | null;
  description?: string | null;
  sku?: string | null;
  upc?: string | null;
  idProductExt?: string | null;
  nameMarca?: string | null;
};

/** Nombre, claves y todas las fichas, sin importar cómo las nombre el proveedor. */
export function productCatalogText(product: CatalogFields): string {
  const specs = normalizeCaracteristicasRows(product.caracteristicas).flatMap(
    (row) => [row.prop, row.value],
  );
  return [
    product.name,
    product.sku,
    product.description,
    product.upc,
    product.idProductExt,
    product.nameMarca,
    ...specs,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" ");
}
