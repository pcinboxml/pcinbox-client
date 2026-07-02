export const PCINBOX_PROVIDER_ID = 1;
export const TECHSMART_PROVIDER_ID = 2;
export const DICOTECH_PROVIDER_ID = 3;

/** Sucursales TechSmart habilitadas para checkout. */
export const TECHSMART_ENABLED_BRANCH_NAMES = ["GDL"] as const;

/** Sucursales TechSmart no disponibles para compra. */
export const TECHSMART_DISABLED_BRANCH_NAMES = ["CDMX"] as const;

export function normalizeBranchName(name?: string | null): string {
  return String(name || "").trim().toUpperCase();
}

export function isTechSmartBranchDisabled(
  branchName?: string | null,
): boolean {
  return (TECHSMART_DISABLED_BRANCH_NAMES as readonly string[]).includes(
    normalizeBranchName(branchName),
  );
}

export function isTechSmartBranchEnabled(
  branchName?: string | null,
): boolean {
  return (TECHSMART_ENABLED_BRANCH_NAMES as readonly string[]).includes(
    normalizeBranchName(branchName),
  );
}

type ProductWithBranch = {
  providerId?: number | string | null;
  storeId?: number | string | null;
  product_stock?: Array<{
    branchId?: number | string | null;
    branches?: { name?: string | null; providerId?: number | string | null };
  }>;
};

export function resolveTechSmartBranchNameFromProduct(
  product: ProductWithBranch,
): string | null {
  if (!product?.product_stock?.length) {
    return null;
  }

  const match = product.product_stock.find(
    (row) => Number(row.branchId) === Number(product.storeId),
  );

  return match?.branches?.name ?? null;
}

export function validateTechSmartCartBranches(
  products: ProductWithBranch[] | null | undefined,
): string | null {
  if (!products?.length) {
    return null;
  }

  for (const product of products) {
    if (Number(product.providerId) !== TECHSMART_PROVIDER_ID) {
      continue;
    }

    const branchName = resolveTechSmartBranchNameFromProduct(product);
    if (branchName && isTechSmartBranchDisabled(branchName)) {
      return "La sucursal CDMX no está disponible para productos TechSmart. Selecciona GDL.";
    }

    if (
      !branchName &&
      product.storeId != null &&
      product.product_stock?.length
    ) {
      const disabledMatch = product.product_stock.find(
        (row) =>
          Number(row.branchId) === Number(product.storeId) &&
          isTechSmartBranchDisabled(row.branches?.name),
      );
      if (disabledMatch) {
        return "La sucursal CDMX no está disponible para productos TechSmart. Selecciona GDL.";
      }
    }
  }

  return null;
}

type BranchStockRow = {
  branchId?: number | string | null;
  stock?: number | string | null;
  branches?: { name?: string | null; providerId?: number | string | null };
};

/** Filtra sucursales no comprables (p. ej. CDMX para TechSmart). */
export function filterPurchasableBranchStocks<
  T extends BranchStockRow,
>(
  providerId: number | string | null | undefined,
  stocks: T[] | null | undefined,
): T[] {
  if (!stocks?.length) {
    return [];
  }

  const normalizedProviderId = Number(providerId);
  return stocks.filter((row) => {
    if (Number(row.branches?.providerId) !== normalizedProviderId) {
      return false;
    }

    if (
      normalizedProviderId === TECHSMART_PROVIDER_ID &&
      isTechSmartBranchDisabled(row.branches?.name)
    ) {
      return false;
    }

    return true;
  });
}

/** TechSmart (2) y Dicotech (3): Paquete Express + Estafeta */
export function isCarrierShippingProvider(
  providerId: number | string | null | undefined,
): boolean {
  const id = Number(providerId);
  return id === TECHSMART_PROVIDER_ID || id === DICOTECH_PROVIDER_ID;
}

/** Todos los proveedores (1, 2, 3): recoger en sucursal PCinBOX-León */
export function getSucursalPickupLabel(
  _providerId?: number | string | null,
): string {
  return "Recoger en sucursal (PCinBOX-LEÓN)";
}

/** PCInBOX (1): sucursal + envío personalizado */
export function isPcinboxProvider(
  providerId: number | string | null | undefined,
): boolean {
  return Number(providerId) === PCINBOX_PROVIDER_ID;
}
