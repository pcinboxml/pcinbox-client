import ProductI from "../interfaces/products/product.interface";
import { resolveProductMaxStock } from "./cartLineHelpers";
import { normalizeBranchName } from "./checkoutProviders";
import { CatalogLiveUpdate } from "./catalogLiveSyncBus";

export type CronStockPayload = {
  idProduct: number;
  idProductExt?: string;
  price?: number;
  stock?: number;
  active?: number;
  branches?: Record<string, number>;
};

export function normalizeCronPayload(
  payload: CronStockPayload | CronStockPayload[],
): CatalogLiveUpdate[] {
  const rows = Array.isArray(payload) ? payload : [payload];
  return rows
    .filter((row) => row?.idProduct != null)
    .map((row) => ({
      idProduct: Number(row.idProduct),
      // Solo price de products (nunca providerPrice).
      price: row.price != null ? Number(row.price) : undefined,
      stock: row.stock != null ? Number(row.stock) : undefined,
      active: row.active != null ? Number(row.active) : undefined,
      branches: row.branches,
      source: "cron" as const,
    }));
}

export function normalizeProveedorProduct(
  data: Partial<ProductI> & { idProduct: number | string },
): CatalogLiveUpdate {
  return {
    idProduct: Number(data.idProduct),
    price: data.price != null ? Number(data.price) : undefined,
    stock: data.stock != null ? Number(data.stock) : undefined,
    source: "proveedor",
  };
}

export function normalizeCartSocketUpdate(data: {
  idProduct: number | string;
  price?: number | string;
  stock?: number | string;
}): CatalogLiveUpdate {
  return {
    idProduct: Number(data.idProduct),
    price: data.price != null ? Number(data.price) : undefined,
    stock: data.stock != null ? Number(data.stock) : undefined,
    source: "proveedor",
  };
}

function normalizeBranchStockMap(
  branches: Record<string, number>,
): Record<string, number> {
  const normalized: Record<string, number> = {};
  for (const [key, qty] of Object.entries(branches)) {
    normalized[normalizeBranchName(key)] = Math.max(0, Number(qty) || 0);
  }
  return normalized;
}

function applyBranchStockMap(
  product: ProductI,
  branches: Record<string, number>,
): ProductI {
  const normalizedBranches = normalizeBranchStockMap(branches);

  if (!product.product_stock?.length) {
    // Sin filas hidratadas: el total se calcula desde el mapa del cron.
    return product;
  }

  return {
    ...product,
    product_stock: product.product_stock.map((row) => {
      const branchName = normalizeBranchName(row.branches?.name);
      if (!branchName || !(branchName in normalizedBranches)) {
        return row;
      }
      return {
        ...row,
        stock: normalizedBranches[branchName] ?? 0,
      };
    }),
  };
}

function sumProductBranchStock(product: ProductI): number {
  return (product.product_stock ?? []).reduce(
    (sum, row) => sum + Math.max(0, Number(row.stock) || 0),
    0,
  );
}

function sumBranchMap(branches: Record<string, number>): number {
  return Object.values(normalizeBranchStockMap(branches)).reduce(
    (sum, qty) => sum + qty,
    0,
  );
}

export function applyCatalogLiveUpdate(
  product: ProductI,
  update: CatalogLiveUpdate,
): ProductI {
  if (Number(product.idProduct) !== Number(update.idProduct)) {
    return product;
  }

  let next: ProductI = { ...product };

  if (update.price != null && Number.isFinite(update.price)) {
    next.price = String(update.price);
  }

  if (update.branches && Object.keys(update.branches).length > 0) {
    next = applyBranchStockMap(next, update.branches);
    next.stock = next.product_stock?.length
      ? sumProductBranchStock(next)
      : sumBranchMap(update.branches);
  } else if (update.stock != null) {
    next.stock = Math.max(0, Number(update.stock) || 0);
  }

  if (update.active != null) {
    next.active = Number(update.active);
  }

  const maxStock = resolveProductMaxStock(next);
  const qty = Number(next.quantity ?? 1);
  if (maxStock <= 0) {
    return next;
  }
  if (qty > maxStock) {
    return { ...next, quantity: maxStock };
  }

  return next;
}

export function applyCatalogLiveUpdates(
  product: ProductI,
  updates: CatalogLiveUpdate[],
): ProductI {
  return updates.reduce(
    (current, update) => applyCatalogLiveUpdate(current, update),
    product,
  );
}

export function isCheckoutLineUnavailable(product: ProductI): boolean {
  return resolveProductMaxStock(product) <= 0;
}

export function checkoutLineStockSignature(product: ProductI): string {
  return `${product.idProduct}:${product.quantity}:${product.storeId ?? ""}:${product.price ?? ""}:${resolveProductMaxStock(product)}`;
}
