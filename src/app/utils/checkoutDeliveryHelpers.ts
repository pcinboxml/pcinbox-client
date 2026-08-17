import {
  DICOTECH_PROVIDER_ID,
  PCINBOX_PROVIDER_ID,
} from "./checkoutProviders";

/** Proveedores con Estafeta / Paquete Express. TechSmart (2) solo sucursal PCinbox. */
export const COURIER_SHIPPING_PROVIDER_IDS = [DICOTECH_PROVIDER_ID] as const;

export function supportsCourierShipping(
  providerId: number | string | null | undefined,
): boolean {
  const id = Number(providerId);
  return (COURIER_SHIPPING_PROVIDER_IDS as readonly number[]).includes(id);
}

export function supportsPcinboxCustomShipping(
  providerId: number | string | null | undefined,
): boolean {
  return Number(providerId) === PCINBOX_PROVIDER_ID;
}

export function sumGroupSubtotalForInsurance(
  products: ReadonlyArray<{
    stock?: number | string | null;
    providerId?: number | string | null;
    price?: number | string | null;
    quantity?: number | string | null;
  }>,
  providerId: number | string,
): number {
  const total = products
    .filter(
      (item) =>
        Number(item.stock) !== 0 &&
        Number(item.providerId) === Number(providerId),
    )
    .reduce(
      (sum, item) =>
        sum + Number(item.price || 0) * (Number(item.quantity) || 1),
      0,
    );

  return Math.round((total + Number.EPSILON) * 100) / 100;
}
