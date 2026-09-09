import { FavoritesI } from "@/app/interfaces/favorites/favorites.interface";
import {
  DICOTECH_PROVIDER_ID,
  getFilteredBranchStocks,
  shouldShowBranchStockTooltip,
  TECHSMART_PROVIDER_ID,
} from "@/app/utils/branchDisplay";

type GetProductFn = (url: string) => Promise<any>;

function needsBranchStockHydration(favorite: FavoritesI): boolean {
  const product = favorite.products;
  if (!product) return false;

  const providerId = Number(product.providerId);
  if (
    providerId !== TECHSMART_PROVIDER_ID &&
    providerId !== DICOTECH_PROVIDER_ID
  ) {
    return false;
  }

  if (!shouldShowBranchStockTooltip(product)) return true;
  return getFilteredBranchStocks(product).length === 0;
}

/**
 * Favoritos vienen de pcinbox-server; el stock por bodega de providers 2/3
 * suele estar completo en server-proveedores (igual que result-search-category).
 */
export async function hydrateFavoritesBranchStock(
  items: FavoritesI[],
  requestGetProveedor: GetProductFn,
): Promise<FavoritesI[]> {
  if (!items.length) return items;

  const results = await Promise.all(
    items.map(async (favorite) => {
      if (!needsBranchStockHydration(favorite) || !favorite.products) {
        return favorite;
      }

      try {
        const resp = await requestGetProveedor(
          `/getProduct/${favorite.products.idProduct}`,
        );
        const data = resp?.data?.data?.data;
        const productStock = data?.product_stock;
        if (!Array.isArray(productStock) || productStock.length === 0) {
          return favorite;
        }

        return {
          ...favorite,
          products: {
            ...favorite.products,
            product_stock: productStock,
            ...(data?.stock != null ? { stock: Number(data.stock) } : {}),
            ...(data?.active != null ? { active: Number(data.active) } : {}),
          },
        };
      } catch {
        return favorite;
      }
    }),
  );

  return results;
}
