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
  markCartMutationFetch,
  setCartFetchCache,
} from "../utils/cartFetchCache";
import { bumpCartMutationEpoch } from "../utils/cartSyncBus";
import {
  getCartLineKey,
  resolveCartStoreId,
  type CartLineRef,
} from "../utils/cartLineHelpers";
import { withCartMutationTimeout } from "../utils/cartMutationGuard";
import { orderCartItems, syncCartAddedOrder } from "../utils/cartAddedOrder";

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

type RemoveCartLineOptions = {
  fullRefresh?: boolean;
  suppressErrorModal?: boolean;
};

function cartHasItems(items: ProductI[]) {
  return items.length > 0;
}

function filterOutLine(
  items: ProductI[],
  lineKey: string,
): ProductI[] {
  return items.filter((item) => getCartLineKey(item) !== lineKey);
}

function patchLineQuantity(
  items: ProductI[],
  lineKey: string,
  quantity: number,
): ProductI[] {
  return items.map((item) =>
    getCartLineKey(item) === lineKey ? { ...item, quantity } : item,
  );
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
      const orderedItems = items.length ? orderCartItems(items) : items;

      setDataCart(orderedItems);

      if (cartHasItems(orderedItems)) {
        if (!hasToken) {
          writeLocalCartStorageFromProducts(orderedItems);
        }
        handleWriteStorageDataCart(orderedItems);
        setCartFetchCache(orderedItems);
        return;
      }

      if (allowEmpty) {
        syncCartAddedOrder([]);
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
        const items = await withCartMutationTimeout(
          getCartCached(() => fetchCartFromNetwork(previousItems), { force }),
        );

        applyCartItems(items, { allowEmpty: true });
        return items;
      } catch {
        return previousItems;
      }
    },
    [applyCartItems, dataCart, fetchCartFromNetwork, hasToken],
  );

  const reconcileAfterMutation = useCallback(
    async (
      nextItems: ProductI[],
      options: { fullRefresh?: boolean } = {},
    ): Promise<ProductI[]> => {
      const fullRefresh = options.fullRefresh ?? true;

      applyCartItems(nextItems, { allowEmpty: true });
      bumpCartMutationEpoch();
      invalidateCartFetchCache();

      if (!fullRefresh || !hasToken) {
        return nextItems;
      }

      markCartMutationFetch();
      // La UI ya quedó optimista; el listado paginado se actualiza vía cartSyncBus.
      // Solo confirmamos carrito completo con el servidor (una petición deduplicada).
      return refreshCartFromServer({ force: true });
    },
    [applyCartItems, hasToken, refreshCartFromServer],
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

    bumpCartMutationEpoch();
    invalidateCartFetchCache();
    return refreshCartFromServer({ force: true });
  };

  const syncCartOnAuth = async () => {
    if (!hasToken) return [];
    return mergeLocalCartIntoServer();
  };

  const syncCartLineQuantity = useCallback(
    async (
      product: ProductI,
      quantity: number,
      options: SyncCartLineOptions = {},
    ) => {
      const fullRefresh = options.fullRefresh ?? true;
      const storeId = resolveCartStoreId(product);
      const cartProduct = { ...product, storeId: storeId ?? undefined };
      const lineKey = getCartLineKey(cartProduct);

      if (!hasToken) {
        const localItems = patchLineQuantity(dataCart ?? [], lineKey, quantity);
        applyCartItems(localItems, { allowEmpty: true });
        bumpCartMutationEpoch();
        return localItems;
      }

      await withCartMutationTimeout(
        requestPost(
          {
            idProduct: Number(cartProduct.idProduct),
            quantity,
            storeId: storeId,
            isDetails: false,
            quantityMode: "set",
          },
          "/cart/addProduct",
        ),
      );

      const patched = patchLineQuantity(dataCart ?? [], lineKey, quantity);
      return withCartMutationTimeout(
        reconcileAfterMutation(patched, { fullRefresh }),
      );
    },
    [applyCartItems, dataCart, hasToken, reconcileAfterMutation, requestPost],
  );

  const changeCartLineQuantity = useCallback(
    async (product: CartLineRef, quantity: number): Promise<ProductI[]> => {
      const storeId = resolveCartStoreId(product as ProductI);
      const cartProduct = {
        ...product,
        storeId: storeId ?? undefined,
      } as ProductI;
      const lineKey = getCartLineKey(cartProduct);

      if (!hasToken) {
        const localItems = patchLineQuantity(dataCart ?? [], lineKey, quantity);
        applyCartItems(localItems, { allowEmpty: true });
        bumpCartMutationEpoch();
        return localItems;
      }

      const resp = await withCartMutationTimeout(
        requestPost(
          {
            idProduct: Number(cartProduct.idProduct),
            quantity,
            storeId,
          },
          "/cart/changeQuantity",
        ),
      );

      if (resp?.status !== 200) {
        throw new Error(
          resp?.data?.message || "No se pudo actualizar la cantidad",
        );
      }

      const patched = patchLineQuantity(dataCart ?? [], lineKey, quantity);
      return withCartMutationTimeout(
        reconcileAfterMutation(patched, { fullRefresh: true }),
      );
    },
    [dataCart, hasToken, reconcileAfterMutation, requestPost],
  );

  const removeCartLine = useCallback(
    async (
      product: CartLineRef,
      options: RemoveCartLineOptions = {},
    ): Promise<ProductI[]> => {
      const fullRefresh = options.fullRefresh ?? true;
      const storeId = resolveCartStoreId(product as ProductI);
      const cartProduct = {
        ...product,
        storeId: storeId ?? undefined,
      } as ProductI;
      const lineKey = getCartLineKey(cartProduct);
      const previousItems = dataCart ?? [];
      const remainingOptimistic = filterOutLine(previousItems, lineKey);

      // Optimistic: la UI responde al instante; si falla el API se revierte.
      applyCartItems(remainingOptimistic, { allowEmpty: true });
      bumpCartMutationEpoch();
      invalidateCartFetchCache();
      markCartMutationFetch();

      if (!hasToken) {
        return remainingOptimistic;
      }

      try {
        const resp = await withCartMutationTimeout(
          requestPost(
            {
              idProduct: cartProduct.idProduct,
              storeId: storeId ?? null,
            },
            "/cart/removeProduct",
            { suppressErrorModal: options.suppressErrorModal ?? false },
          ),
        );

        if (resp?.status !== 200) {
          throw new Error(
            resp?.data?.message || "No se pudo eliminar el producto",
          );
        }

        if (!fullRefresh) {
          setCartFetchCache(remainingOptimistic);
          return remainingOptimistic;
        }

        return await withCartMutationTimeout(
          refreshCartFromServer({ force: true }),
        );
      } catch (error) {
        applyCartItems(previousItems, { allowEmpty: true });
        bumpCartMutationEpoch();
        invalidateCartFetchCache();
        markCartMutationFetch();
        throw error;
      }
    },
    [applyCartItems, dataCart, hasToken, refreshCartFromServer, requestPost],
  );

  const changeCartBranch = useCallback(
    async (
      product: CartLineRef,
      newStoreId: number,
      quantity?: number,
    ): Promise<ProductI[]> => {
      const storeId = resolveCartStoreId(product as ProductI);
      const lineKey = getCartLineKey({
        ...product,
        storeId: storeId ?? undefined,
      } as ProductI);

      if (!hasToken) {
        const nextQty =
          quantity ??
          (Number(
            (dataCart ?? []).find((i) => getCartLineKey(i) === lineKey)?.quantity,
          ) || 1);
        const remaining = filterOutLine(dataCart ?? [], lineKey);
        const moved = (dataCart ?? []).find((i) => getCartLineKey(i) === lineKey);
        if (!moved) return dataCart ?? [];
        const next = [
          ...remaining,
          {
            ...moved,
            storeId: Number(newStoreId),
            quantity: nextQty,
          },
        ];
        applyCartItems(next, { allowEmpty: true });
        bumpCartMutationEpoch();
        return next;
      }

      const resp = await withCartMutationTimeout(
        requestPost(
          {
            idProduct: product.idProduct,
            storeId: newStoreId,
          },
          "/cart/changeSucursal",
        ),
      );

      if (resp?.status !== 200) {
        throw new Error(
          resp?.data?.message || "No se pudo cambiar la bodega",
        );
      }

      const nextQty =
        quantity ??
        (Number(
          (dataCart ?? []).find((i) => getCartLineKey(i) === lineKey)?.quantity,
        ) || 1);
      const remaining = filterOutLine(dataCart ?? [], lineKey);
      const moved = (dataCart ?? []).find((i) => getCartLineKey(i) === lineKey);
      const patched = moved
        ? [
            ...remaining,
            {
              ...moved,
              storeId: Number(newStoreId),
              quantity: nextQty,
            },
          ]
        : remaining;

      return withCartMutationTimeout(
        reconcileAfterMutation(patched, { fullRefresh: true }),
      );
    },
    [dataCart, hasToken, reconcileAfterMutation, requestPost],
  );

  const clearCartEverywhere = async () => {
    const previousItems = dataCart ?? [];

    // Optimistic: vaciar UI al instante.
    bumpCartMutationEpoch();
    invalidateCartFetchCache();
    markCartMutationFetch();
    applyCartItems([], { allowEmpty: true });

    if (!hasToken) return;

    try {
      await withCartMutationTimeout(requestPost({}, "/cart/removeAllCart"));
    } catch (error) {
      applyCartItems(previousItems, { allowEmpty: true });
      bumpCartMutationEpoch();
      invalidateCartFetchCache();
      markCartMutationFetch();
      throw error;
    }
  };

  return {
    refreshCartFromServer,
    mergeLocalCartIntoServer,
    syncCartOnAuth,
    syncCartLineQuantity,
    changeCartLineQuantity,
    removeCartLine,
    changeCartBranch,
    clearCartEverywhere,
  };
}
