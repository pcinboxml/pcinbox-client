import ProductI from "@/app/interfaces/products/product.interface";
import {
  DICOTECH_PROVIDER_ID,
  getFilteredBranchStocks,
  PCINBOX_PROVIDER_ID,
  TECHSMART_PROVIDER_ID,
} from "@/app/utils/branchDisplay";

/** No se puede agregar/comprar: inactive, sin stock (P1) o sin stock en sucursales (P2/P3). */
export function isProductPurchaseDisabled(
  product: Pick<ProductI, "active" | "stock" | "providerId" | "product_stock"> | null | undefined,
): boolean {
  if (!product) return true;

  const activeRaw = product.active;
  if (activeRaw != null && activeRaw !== "") {
    if (Number(activeRaw) === 0) return true;
  }

  const providerId = Number(product.providerId);

  if (
    providerId === TECHSMART_PROVIDER_ID ||
    providerId === DICOTECH_PROVIDER_ID
  ) {
    const branches = getFilteredBranchStocks(product as ProductI);
    if (branches.length > 0) {
      return !branches.some((branch) => Number(branch.stock) > 0);
    }
  }

  if (providerId === PCINBOX_PROVIDER_ID || Number.isNaN(providerId)) {
    return Number(product.stock ?? 0) <= 0;
  }

  return Number(product.stock ?? 0) <= 0;
}
