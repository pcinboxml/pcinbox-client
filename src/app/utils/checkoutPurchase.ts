export type DeliveryGroup = {
  storeId?: string | number | null;
  providerId: number;
};

export type DataPurchaseEntry = {
  shipping_method: string;
  idAddress: number | null;
  /** Flag: el servidor calcula el monto real del seguro */
  seguroEnvio: boolean;
  costoSeguroEnvio: number;
};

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
    idAddress: idAddress ? Number(idAddress) : null,
    seguroEnvio: wantsInsurance,
    costoSeguroEnvio: wantsInsurance ? 1 : 0,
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
    const groupKey = `${group.storeId || "null"}-${group.providerId}`;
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
