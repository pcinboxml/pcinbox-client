export type DeliveryGroup = {
  /** Clave del grupo tal como la devuelve el backend (preferida). */
  groupKey?: string;
  storeId?: string | number | null;
  providerId: number;
};

export type DataPurchaseEntry = {
  shipping_method: string;
  idAddress: number | null;
  /** Flag: el servidor calcula el monto real del seguro */
  seguroEnvio: boolean;
};

const HOME_DELIVERY_METHODS = new Set([
  "envioLeon",
  "paqueteexpress",
  "estafeta",
]);

/** Misma regla que checkoutValidation / server-pasarela-de-pagos. */
export function buildDeliveryGroupKey(
  storeId?: string | number | null,
  providerId?: string | number | null,
  licenseType?: string | null,
): string {
  const normalizedStoreId =
    storeId == null || storeId === "" || String(storeId) === "null"
      ? "null"
      : String(storeId);

  const base = `${normalizedStoreId}-${Number(providerId)}`;
  const normalizedLicense = String(licenseType ?? "").toLowerCase();
  if (
    normalizedLicense === "windows" ||
    normalizedLicense === "antivirus" ||
    normalizedLicense === "office"
  ) {
    return `${base}-digital`;
  }

  return base;
}

export function resolvePurchaseAddressId(
  value: unknown,
): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function shippingMethodNeedsAddress(method: string): boolean {
  return HOME_DELIVERY_METHODS.has(method);
}

/**
 * Construye una entrada de dataPurchase sin montos de envío del cliente.
 * El backend recalcula shipping/insurance en calculateOrderQuote.
 */
export function buildDataPurchaseEntry(
  shippingMethod: string,
  idAddress: number | null | undefined,
  insuranceRequired?: string | boolean,
): DataPurchaseEntry {
  const wantsInsurance =
    insuranceRequired === true ||
    insuranceRequired === "si" ||
    insuranceRequired === "yes";

  return {
    shipping_method: shippingMethod,
    idAddress: resolvePurchaseAddressId(idAddress),
    seguroEnvio: wantsInsurance,
  };
}

export function buildDataPurchase(
  groups: DeliveryGroup[],
  optionEnvio: Record<string, string>,
  addressByStore: Record<string, number>,
  seguroEnvio: Record<string, { required?: string }>,
): Record<string, DataPurchaseEntry> {
  const dataPurchase: Record<string, DataPurchaseEntry> = {};

  for (const group of groups) {
    const groupKey =
      group.groupKey ??
      buildDeliveryGroupKey(group.storeId, group.providerId);
    const shippingMethod = optionEnvio[groupKey];

    if (!shippingMethod) continue;

    dataPurchase[groupKey] = buildDataPurchaseEntry(
      shippingMethod,
      addressByStore[groupKey],
      seguroEnvio[groupKey]?.required,
    );
  }

  return dataPurchase;
}

export function isAllSucursalDelivery(
  dataPurchase: Record<string, DataPurchaseEntry | unknown> | undefined,
): boolean {
  if (!dataPurchase || Object.keys(dataPurchase).length === 0) return false;
  return Object.values(dataPurchase).every(
    (entry: any) => entry?.shipping_method === "sucursal",
  );
}

/** Mostrar línea de envío en resumen solo si hay método físico con costo o distinto a sucursal/digital. */
export function shouldShowShippingOnSummary(
  dataPurchase: Record<string, DataPurchaseEntry | unknown> | undefined,
  shippingTotal = 0,
): boolean {
  if (shippingTotal > 0) return true;
  if (!dataPurchase || Object.keys(dataPurchase).length === 0) return false;

  const methods = Object.values(dataPurchase)
    .map((entry: any) => entry?.shipping_method)
    .filter(Boolean);

  if (methods.length === 0) return false;

  return !methods.every(
    (method) => method === "sucursal" || method === "digital",
  );
}

export function hasShippingInsuranceRequested(
  dataPurchase: Record<string, DataPurchaseEntry | unknown> | undefined,
): boolean {
  if (!dataPurchase) return false;

  return Object.values(dataPurchase).some(
    (entry: any) => entry?.seguroEnvio === true,
  );
}

/** Seguro: solo si el cliente lo solicitó o el backend devolvió un monto > 0. */
export function shouldShowInsuranceOnSummary(
  dataPurchase: Record<string, DataPurchaseEntry | unknown> | undefined,
  insuranceTotal = 0,
): boolean {
  return insuranceTotal > 0 || hasShippingInsuranceRequested(dataPurchase);
}
