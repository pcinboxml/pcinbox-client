export const COURIER_SHIPPING_PROVIDER_IDS = [2, 3] as const;

export function supportsCourierShipping(
  providerId: number | string | null | undefined,
): boolean {
  const id = Number(providerId);
  return (COURIER_SHIPPING_PROVIDER_IDS as readonly number[]).includes(id);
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
