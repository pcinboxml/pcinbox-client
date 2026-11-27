import ProductI from "@/app/interfaces/products/product.interface";

import {
  isTechSmartBranchDisabled,
  TECHSMART_PROVIDER_ID,
} from "./checkoutProviders";

export const PCINBOX_PROVIDER_ID = 1;
export const DICOTECH_PROVIDER_ID = 3;
export { TECHSMART_PROVIDER_ID, isTechSmartBranchDisabled };

type BranchStockRow = {
  id: number;
  name: string;
  stock: number;
  rawName?: string | null;
};

export function getBranchDisplayName(sucursal: {
  branches?: { name?: string | null; providerId?: number | string | null };
  name?: string | null;
}): string {
  const providerId = Number(sucursal?.branches?.providerId);
  const name = sucursal?.branches?.name;

  if (providerId === DICOTECH_PROVIDER_ID) {
    switch (name) {
      case "santafe":
        return "PCinBOX-SFD";
      case "leon2":
        return "PCinBOX-León";
      case "dicoags2":
        return "PCinBOX-AG2D";
      case "Arboledas":
        return "PCinBOX-AGD";
      case "CDMX":
        return "PCinBOX-CDMX";
      case "GDL":
        return "PCinBOX-GDL";
      default:
        return name ?? "";
    }
  }

  if (providerId === TECHSMART_PROVIDER_ID) {
    switch (name) {
      case "GDL":
        return "PCinBOX-GDL";
      case "CDMX":
        return "PCinBOX-CDMX";
      default:
        return name ?? sucursal?.name ?? "";
    }
  }

  return name ?? sucursal?.name ?? "";
}

/** Bodegas cuyo stock llega a León en 2–3 días hábiles (pickup en sucursal). */
export const REMOTE_PICKUP_BRANCH_LABELS = [
  "PCinBOX-SFD",
  "PCinBOX-GDL",
  "PCinBOX-CDMX",
] as const;

export function isRemotePickupBranchLabel(
  label: string | null | undefined,
): boolean {
  if (!label) return false;
  return (REMOTE_PICKUP_BRANCH_LABELS as readonly string[]).includes(label);
}

/** Nombre de sucursal para headers de checkout (confirma / opciones-entrega). */
export function resolveProductBranchLabel(
  product:
    | Pick<ProductI, "product_stock" | "storeId">
    | null
    | undefined,
  storeId?: number | string | null,
): string {
  const sid = storeId ?? product?.storeId ?? null;
  const stocks = product?.product_stock ?? [];
  const found = stocks.find(
    (row) =>
      Number(row.branchId) === Number(sid) ||
      Number(row.branches?.idBranche) === Number(sid),
  );

  if (found) {
    const name = getBranchDisplayName(found);
    if (name) return name;
  }

  // null/undefined/"" y Number(null)===0 (bug típico al coercear) → León
  if (
    sid == null ||
    sid === "" ||
    Number.isNaN(Number(sid)) ||
    Number(sid) === 0
  ) {
    return "PCinBOX-León";
  }
  return `Bodega ${sid}`;
}

export function shouldShowBranchStockTooltip(
  product: Pick<ProductI, "providerId" | "product_stock">,
): boolean {
  const providerId = Number(product.providerId);

  if (
    providerId === PCINBOX_PROVIDER_ID ||
    Number.isNaN(providerId)
  ) {
    return false;
  }

  return (
    (providerId === TECHSMART_PROVIDER_ID ||
      providerId === DICOTECH_PROVIDER_ID) &&
    !!product.product_stock?.length
  );
}

/** Orden fijo en el tooltip “Stock por sucursal”. */
const TECHSMART_TOOLTIP_BRANCH_ORDER = ["GDL", "CDMX"] as const;
const DICOTECH_TOOLTIP_BRANCH_ORDER = ["leon2", "santafe"] as const;

function tooltipBranchOrderIndex(
  providerId: number,
  rawName?: string | null,
): number {
  const name = String(rawName || "").trim();

  if (providerId === TECHSMART_PROVIDER_ID) {
    const idx = TECHSMART_TOOLTIP_BRANCH_ORDER.findIndex(
      (branch) => branch.toUpperCase() === name.toUpperCase(),
    );
    return idx < 0 ? Number.MAX_SAFE_INTEGER : idx;
  }

  if (providerId === DICOTECH_PROVIDER_ID) {
    const idx = DICOTECH_TOOLTIP_BRANCH_ORDER.findIndex(
      (branch) => branch.toLowerCase() === name.toLowerCase(),
    );
    return idx < 0 ? Number.MAX_SAFE_INTEGER : idx;
  }

  return 0;
}

function sortTooltipBranches(
  providerId: number,
  branches: BranchStockRow[],
): BranchStockRow[] {
  return [...branches].sort(
    (a, b) =>
      tooltipBranchOrderIndex(providerId, a.rawName) -
      tooltipBranchOrderIndex(providerId, b.rawName),
  );
}

export function getFilteredBranchStocks(product: ProductI): BranchStockRow[] {
  if (!product.product_stock?.length) return [];

  const providerId = Number(product.providerId);

  const branches = product.product_stock
    .filter(
      (productStock) =>
        Number(productStock.branches?.providerId) === providerId,
    )
    .map((productStock) => ({
      id: productStock.idProductStock,
      name: getBranchDisplayName(productStock),
      stock: productStock.stock,
      rawName: productStock.branches?.name,
    }));

  if (providerId === DICOTECH_PROVIDER_ID) {
    const allowed = ["santafe", "leon2"];
    return sortTooltipBranches(
      providerId,
      branches.filter((branch) => allowed.includes(branch.rawName ?? "")),
    );
  }

  return sortTooltipBranches(providerId, branches);
}
