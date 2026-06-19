export type CartSummary = {
  subtotal: number;
  itemCount: number;
};

export const EMPTY_CART_SUMMARY: CartSummary = {
  subtotal: 0,
  itemCount: 0,
};

export function parseCartSummary(payload: unknown): CartSummary {
  const summary = (payload as { summary?: Partial<CartSummary> } | null)?.summary;
  return {
    subtotal: Number(summary?.subtotal ?? 0),
    itemCount: Number(summary?.itemCount ?? 0),
  };
}
