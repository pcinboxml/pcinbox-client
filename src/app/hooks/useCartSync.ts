"use client";

import ProductI from "../interfaces/products/product.interface";
import { useCallback } from "react";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import {
  clearLocalCartStorage,
  discardStaleLocalCartIfNotMergeable,
  readLocalCartStorageForMerge,
  writeLocalCartStorageFromProducts,
} from "../utils/cartSync";
import {
  getCartCached,
  invalidateCartFetchCache,
  setCartFetchCache,
} from "../utils/cartFetchCache";
import {
  getCartLineKey,
  resolveCartStoreId,
} from "../utils/cartLineHelpers";

type ApplyCartOptions = {
  /** Permite vaciar localStorage cuando el servidor confirma carrito vacío. */
  allowEmpty?: boolean;
};

type RefreshCartOptions = {
  /** true tras agregar/quitar productos; false solo reutiliza caché reciente. */
  force?: boolean;
};

type SyncCartLineOptions = {
  /**
   * true (default): recarga getCart completo (checkout/confirma).
   * false: solo parchea dataCart — listados paginados (modal/órdenes).
   */
  fullRefresh?: boolean;
};

function cartHasItems(items: ProductI[]) {
  return items.length > 0;
}

export default function useCartSync() {
  const { setDataCart, hasToken, dataCart } = useTheContext();
  const { requestGet, requestPost } = useService();
  const { handleWriteStorageDataCart } = useStorage();

  const fetchCartFromNetwork = useCallback(
    async (previousItems: ProductI[]): Promise<ProductI[]> => {
      const resp = await requestGet("/cart/getCart", true);

      if (resp?.status === 200) {
        const items = Array.isArray(resp.data?.data) ? resp.data.data : [];

        if (!cartHasItems(items) && cartHasItems(previousItems)) {
          await new Promise((resolve) => setTimeout(resolve, 350));

          const retry = await requestGet("/cart/getCart", true);
          if (retry?.status === 200) {
            return Array.isArray(retry.data?.data) ? retry.data.data : [];
          }
        }

        return items;
      }

      return previousItems;
    },
    [requestGet],
  );

  const applyCartItems = useCallback(
    (items: ProductI[], options: ApplyCartOptions = {}) => {
      const { allowEmpty = false } = options;

      setDataCart(items);

      if (cartHasItems(items)) {
        if (!hasToken) {
          writeLocalCartStorageFromProducts(items);
        }
        handleWriteStorageDataCart(items);
        setCartFetchCache(items);
        return;
      }

      if (allowEmpty) {
        clearLocalCartStorage();
        handleWriteStorageDataCart([]);
        setCartFetchCache([]);
      }
    },
    [handleWriteStorageDataCart, hasToken, setDataCart],
  );

  const refreshCartFromServer = useCallback(
    async (
      options: RefreshCartOptions = { force: true },
    ): Promise<ProductI[]> => {
      if (!hasToken) {
        return [];
      }

      const previousItems = dataCart ?? [];
      const force = options.force ?? true;

      try {
        const items = await getCartCached(
          () => fetchCartFromNetwork(previousItems),
          { force },
        );

        applyCartItems(items, { allowEmpty: true });
        return items;
      } catch {
        return previousItems;
      }
    },
    [applyCartItems, dataCart, fetchCartFromNetwork, hasToken],
  );

  const mergeLocalCartIntoServer = async () => {
    if (!hasToken) return refreshCartFromServer({ force: true });

    discardStaleLocalCartIfNotMergeable();

    const localRefs = readLocalCartStorageForMerge();

    if (localRefs.length > 0) {
      try {
        await requestPost(
          {
            dataCart: localRefs.map((item) => ({
              idProduct: item.idProduct,
              quantity: Number(item.quantity) || 1,
              storeId: item.storeId ?? null,
            })),
          },
          "/cart/addProductFromStorage",
        );

        clearLocalCartStorage();
      } catch {
        // Conservar localStorage para reintentar en el próximo sync.
      }
    }

    invalidateCartFetchCache();
    return refreshCartFromServer({ force: true });
  };

  const syncCartOnAuth = async () => {
    if (!hasToken) return [];
    return mergeLocalCartIntoServer();
  };

  const syncCartLineQuantity = async (
    product: ProductI,
    quantity: number,
    options: SyncCartLineOptions = {},
  ) => {
    const fullRefresh = options.fullRefresh ?? true;
    const storeId = resolveCartStoreId(product);
    const cartProduct = { ...product, storeId: storeId ?? undefined };
    const lineKey = getCartLineKey(cartProduct);

    if (!hasToken) {
      const localItems = dataCart.map((item) =>
        getCartLineKey(item) === lineKey ? { ...item, quantity } : item,
      );

      applyCartItems(localItems, { allowEmpty: true });
      return localItems;
    }

    await requestPost(
      {
        idProduct: Number(cartProduct.idProduct),
        quantity,
        storeId: storeId,
        isDetails: false,
        quantityMode: "set",
      },
      "/cart/addProduct",
    );

    invalidateCartFetchCache();

    if (!fullRefresh) {
      const patched = (dataCart ?? []).map((item) =>
        getCartLineKey(item) === lineKey ? { ...item, quantity } : item,
      );
      applyCartItems(patched, { allowEmpty: true });
      return patched;
    }

    return refreshCartFromServer({ force: true });
  };

  const clearCartEverywhere = async () => {
    if (hasToken) {
      await requestPost({}, "/cart/removeAllCart");
    }

    invalidateCartFetchCache();
    applyCartItems([], { allowEmpty: true });
  };

  return {
    refreshCartFromServer,
    mergeLocalCartIntoServer,
    syncCartOnAuth,
    syncCartLineQuantity,
    clearCartEverywhere,
  };
}
