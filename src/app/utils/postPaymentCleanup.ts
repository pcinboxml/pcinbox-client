"use client";

import ProductI from "../interfaces/products/product.interface";

type CleanupDeps = {
  dataCart: ProductI[];
  requestPost: (
    body: unknown,
    path: string,
  ) => Promise<{ status: number }>;
  clearCheckoutState: () => void;
};

/**
 * Tras un pago exitoso: vacía carrito en servidor y limpia checkout local.
 */
export async function runPostPaymentCleanup({
  dataCart,
  requestPost,
  clearCheckoutState,
}: CleanupDeps): Promise<void> {
  if (dataCart?.length > 0) {
    try {
      await requestPost({ dataCart }, "/cart/removeAllCart");
    } catch {
      // El webhook puede haber vaciado el carrito; no bloquear la UI.
    }
  }

  clearCheckoutState();
}
