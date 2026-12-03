import ProductI from "@/app/interfaces/products/product.interface";
import {
  DICOTECH_PROVIDER_ID,
  PCINBOX_PROVIDER_ID,
  TECHSMART_PROVIDER_ID,
  normalizeBranchName,
} from "./checkoutProviders";

export type BranchStockFilterId = "leon2" | "santafe" | "GDL" | "CDMX";

export type BranchStockFilterOption = {
  id: BranchStockFilterId;
  label: string;
  providerId: number;
  matchName: string;
};

/** Sucursales DicoTech + TechSmart para filtro de disponibilidad. */
export const BRANCH_STOCK_FILTER_OPTIONS: readonly BranchStockFilterOption[] = [
  {
    id: "leon2",
    label: "PCinBOX-León",
    providerId: DICOTECH_PROVIDER_ID,
    matchName: "leon2",
  },
  {
    id: "santafe",
    label: "PCinBOX-SFD",
    providerId: DICOTECH_PROVIDER_ID,
    matchName: "santafe",
  },
  {
    id: "GDL",
    label: "PCinBOX-GDL",
    providerId: TECHSMART_PROVIDER_ID,
    matchName: "GDL",
  },
  {
    id: "CDMX",
    label: "PCinBOX-CDMX",
    providerId: TECHSMART_PROVIDER_ID,
    matchName: "CDMX",
  },
] as const;

const VALID_IDS = new Set(
  BRANCH_STOCK_FILTER_OPTIONS.map((option) => option.id),
);

export function parseBranchStockFilterIds(
  raw?: string | null,
): BranchStockFilterId[] {
  if (!raw?.trim()) return [];
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is BranchStockFilterId =>
      VALID_IDS.has(part as BranchStockFilterId),
    );
}

export function serializeBranchStockFilterIds(
  ids: BranchStockFilterId[],
): string | undefined {
  return ids.length > 0 ? ids.join(",") : undefined;
}

export function productHasStockInBranch(
  product: Pick<ProductI, "product_stock"> &
    Partial<Pick<ProductI, "providerId" | "stock" | "active">>,
  option: BranchStockFilterOption,
): boolean {
  // Productos propios PCinBOX (providerId 1) activos y con stock viven en
  // la bodega León, aunque no tengan filas en product_stock.
  if (
    option.id === "leon2" &&
    Number(product.providerId) === PCINBOX_PROVIDER_ID &&
    Number(product.stock) > 0 &&
    Number(product.active) === 1
  ) {
    return true;
  }

  if (!product.product_stock?.length) return false;

  const target = normalizeBranchName(option.matchName);

  return product.product_stock.some((row) => {
    if (Number(row.branches?.providerId) !== option.providerId) return false;
    if (normalizeBranchName(row.branches?.name) !== target) return false;
    return Number(row.stock) > 0;
  });
}

/**
 * Sin selección → todos.
 * Con una o varias bodegas → stock > 0 en cada bodega elegida.
 * Así no entra un producto que tiene existencia en una y 0 en otra.
 */
export function productMatchesSelectedBranches(
  product: Pick<ProductI, "product_stock"> &
    Partial<Pick<ProductI, "providerId" | "stock" | "active">>,
  selectedIds: BranchStockFilterId[],
): boolean {
  if (!selectedIds.length) return true;

  return selectedIds.every((id) => {
    const option = BRANCH_STOCK_FILTER_OPTIONS.find((item) => item.id === id);
    return option ? productHasStockInBranch(product, option) : false;
  });
}

export function countProductsWithBranchStock(
  products: (Pick<ProductI, "product_stock"> &
    Partial<Pick<ProductI, "providerId" | "stock" | "active">>)[],
  option: BranchStockFilterOption,
): number {
  return products.filter((product) =>
    productHasStockInBranch(product, option),
  ).length;
}
