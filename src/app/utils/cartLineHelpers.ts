import ProductI from "../interfaces/products/product.interface";
import { filterPurchasableBranchStocks } from "./checkoutProviders";

export function getCartLineKey(product: Pick<ProductI, "idProduct" | "storeId">) {
  return `${product.idProduct}-${product.storeId ?? ""}`;
}

function getPurchasableStocks(
  product: Pick<ProductI, "providerId" | "product_stock">,
) {
  return filterPurchasableBranchStocks(
    product.providerId,
    product.product_stock ?? [],
  );
}

export function resolveCartStoreId(
  product: Pick<ProductI, "storeId" | "product_stock" | "providerId">,
): number | null {
  if (product.storeId != null && product.storeId !== ("" as unknown as number)) {
    const parsed = Number(product.storeId);
    return Number.isNaN(parsed) ? null : parsed;
  }

  const stocks = getPurchasableStocks(product);
  if (stocks.length === 1 && stocks[0]?.branchId != null) {
    return Number(stocks[0].branchId);
  }

  const withStock = stocks.find((branch) => Number(branch?.stock) > 0);
  return withStock?.branchId != null ? Number(withStock.branchId) : null;
}

export function findCartLine(
  cart: ProductI[] | undefined,
  product: Pick<ProductI, "idProduct" | "storeId" | "product_stock" | "providerId">,
) {
  const storeId = resolveCartStoreId(product);

  const exact = cart?.find(
    (item) =>
      String(item.idProduct) === String(product.idProduct) &&
      String(item.storeId ?? "") === String(storeId ?? ""),
  );

  if (exact) return exact;

  const sameProduct =
    cart?.filter(
      (item) => String(item.idProduct) === String(product.idProduct),
    ) ?? [];

  if (sameProduct.length === 1) {
    return sameProduct[0];
  }

  if (sameProduct.length > 1) {
    const totalQty = sameProduct.reduce(
      (sum, item) => sum + Number(item.quantity ?? 0),
      0,
    );
    const primary = sameProduct.reduce((best, item) =>
      Number(item.quantity ?? 0) > Number(best.quantity ?? 0) ? item : best,
    );
    return { ...primary, quantity: totalQty };
  }

  return undefined;
}

function matchesBranchStoreId(
  row: {
    branchId?: number | string | null;
    branches?: { idBranche?: number | null };
  },
  storeId: number | null,
): boolean {
  if (storeId == null) return false;
  return (
    Number(row.branchId) === Number(storeId) ||
    Number(row.branches?.idBranche) === Number(storeId)
  );
}

export function resolveProductMaxStock(product: ProductI): number {
  const aggregateStock = Math.max(0, Number(product.stock ?? 0));
  const storeId = resolveCartStoreId(product);
  const purchasable = getPurchasableStocks(product);

  if (Number(product.providerId) === 1 || !purchasable.length) {
    return aggregateStock;
  }

  const stockRow =
    storeId != null
      ? purchasable.find((branch) => matchesBranchStoreId(branch, storeId))
      : purchasable.find((branch) => Number(branch?.stock) > 0) ?? purchasable[0];

  if (!stockRow) {
    return aggregateStock;
  }

  const branchStock = Math.max(0, Number(stockRow.stock ?? 0));

  if (branchStock === 0 && aggregateStock > 0 && storeId != null) {
    const anyBranchWithStock = purchasable.some(
      (branch) => Number(branch.stock) > 0,
    );
    if (!anyBranchWithStock) {
      return aggregateStock;
    }
  }

  return branchStock;
}

export type AddToCartApiData = {
  quantity?: number;
  previousQuantity?: number;
  quantityAdded?: number;
  maxStock?: number;
  stockLimitReached?: boolean;
  alreadyAtMax?: boolean;
};
