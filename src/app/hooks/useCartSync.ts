"use client";

import { useCallback } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import {
  applyServerCartPayload,
  clearLocalCartRefs,
  clearPendingLocalCartRefs,
  readPendingLocalCartRefs,
} from "../utils/cartSync";

export type CartRequestOptions = {
  /** No mostrar modal global de error (operaciones en background). */
  silent?: boolean;
};

export function useCartSync() {
  const { setDataCart, setCartSummary } = useTheContext();
  const { requestGet, requestPost } = useService();

  const refreshCartFromServer = useCallback(
    async (options?: CartRequestOptions) => {
      try {
        const resp = await requestGet("/cart/getCart", {
          silent: options?.silent,
        });
        if (resp?.status === 200) {
          return applyServerCartPayload(resp.data, setDataCart, setCartSummary);
        }
      } catch {
        // ignore
      }
      return null;
    },
    [requestGet, setDataCart, setCartSummary],
  );

  /**
   * Hidrata carrito desde BD. Solo fusiona localStorage legacy (guest) una vez;
   * nunca re-suma cantidades en cada refresh.
   */
  const hydrateCartForSession = useCallback(async () => {
    clearLocalCartRefs();

    const pendingRefs = readPendingLocalCartRefs();

    if (pendingRefs.length > 0) {
      try {
        await requestPost(
          { dataCart: pendingRefs },
          "/cart/addProductFromStorage",
          { silent: true },
        );
        clearPendingLocalCartRefs();
      } catch {
        // Si falla el merge legacy, no bloquear la carga del carrito del servidor.
      }
    }

    return refreshCartFromServer({ silent: true });
  }, [requestPost, refreshCartFromServer]);

  const syncCartLineQuantity = useCallback(
    async (product: ProductI, quantity: number) => {
      await requestPost(
        {
          idProduct: Number(product.idProduct),
          quantity,
          storeId: product.storeId ?? null,
          isDetails: false,
          quantityMode: "set",
        },
        "/cart/addProduct",
      );
      return refreshCartFromServer();
    },
    [requestPost, refreshCartFromServer],
  );

  return {
    refreshCartFromServer,
    hydrateCartForSession,
    syncCartLineQuantity,
  };
}

export default useCartSync;
