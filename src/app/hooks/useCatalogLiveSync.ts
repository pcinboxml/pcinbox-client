"use client";

import { useEffect, useRef } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import { setCartFetchCache } from "../utils/cartFetchCache";
import { writeLocalCartStorageFromProducts } from "../utils/cartSync";
import { hasAuthToken } from "../utils/authStorage";
import {
  applyCatalogLiveUpdate,
  applyCatalogLiveUpdates,
  normalizeCartSocketUpdate,
  normalizeCronPayload,
  normalizeProveedorProduct,
} from "../utils/catalogLiveSync.utils";
import {
  CatalogLiveUpdate,
  notifyCatalogLiveSync,
} from "../utils/catalogLiveSyncBus";
import { queryClient } from "../providers/ReactQueryProvider";
import { isActiveCatalogSearchHit } from "../utils/catalogSearchVisibility";

function patchEnterpriseSearchCache(updates: CatalogLiveUpdate[]) {
  if (!updates.length) return;

  queryClient.setQueriesData(
    { queryKey: ["enterprise-search"] },
    (old: unknown) => {
      if (!Array.isArray(old)) return old;
      return (old as ProductI[])
        .map((item) => applyCatalogLiveUpdates(item, updates))
        .filter((item) => isActiveCatalogSearchHit(item));
    },
  );
}

function mapCartLines(
  cart: ProductI[],
  updates: CatalogLiveUpdate[],
): ProductI[] {
  return cart.map((item) => applyCatalogLiveUpdates(item, updates));
}

function mapFavorites(
  favorites: any[],
  updates: CatalogLiveUpdate[],
): any[] {
  return favorites.map((item) => {
    const productId = Number(item.productId ?? item.products?.idProduct);
    const update = updates.find((row) => row.idProduct === productId);
    if (!update) return item;

    const products = item.products
      ? applyCatalogLiveUpdate(
          {
            ...item.products,
            idProduct: String(item.products.idProduct ?? productId),
            quantity: Number(item.products.quantity ?? 1),
          } as ProductI,
          update,
        )
      : item.products;

    return {
      ...item,
      products,
      stock: products?.stock ?? item.stock,
      ...(products?.active != null ? { active: products.active } : {}),
    };
  });
}

/**
 * Escucha sockets del cron y proveedores; mantiene carrito, comprar ahora,
 * favoritos y catálogo alineados con precio/stock en tiempo real.
 */
export default function useCatalogLiveSync() {
  const {
    setDataCart,
    setBuyNowProduct,
    setDataFavorites,
    setDataProducts,
    socketServer,
    socketCron,
    socketPagos,
  } = useTheContext();

  const pendingRef = useRef<CatalogLiveUpdate[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const flushUpdates = (updates: CatalogLiveUpdate[]) => {
      if (!updates.length) return;

      const affected: ProductI[] = [];
      let cartSnapshot: ProductI[] = [];
      let buyNowSnapshot: ProductI | null = null;

      setDataCart((prev) => {
        const next = mapCartLines(prev, updates);
        cartSnapshot = next;
        next.forEach((line, index) => {
          if (line !== prev[index]) {
            affected.push(line);
          }
        });
        return next;
      });

      if (cartSnapshot.length > 0 || updates.length > 0) {
        setCartFetchCache(cartSnapshot);
        if (!hasAuthToken()) {
          writeLocalCartStorageFromProducts(cartSnapshot);
        }
      }

      setBuyNowProduct((prev) => {
        if (!prev) {
          buyNowSnapshot = null;
          return prev;
        }
        const update = updates.find(
          (row) => row.idProduct === Number(prev.idProduct),
        );
        if (!update) {
          buyNowSnapshot = prev;
          return prev;
        }
        const next = applyCatalogLiveUpdate(prev, update);
        buyNowSnapshot = next;
        affected.push(next);
        return next;
      });

      setDataFavorites((prev) => mapFavorites(prev, updates));

      setDataProducts((prev) =>
        prev.map((item) => applyCatalogLiveUpdates(item, updates)),
      );

      // Búsquedas enterprise: actualizar y ocultar inactivos / sin stock.
      patchEnterpriseSearchCache(updates);
      notifyCatalogLiveSync({
        updates,
        affectedProducts: affected,
        cartSnapshot,
        buyNowSnapshot,
      });
    };

    const scheduleFlush = (updates: CatalogLiveUpdate[]) => {
      pendingRef.current.push(...updates);
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
      }
      flushTimerRef.current = setTimeout(() => {
        const batch = pendingRef.current;
        pendingRef.current = [];
        flushTimerRef.current = null;
        flushUpdates(batch);
      }, 120);
    };

    const onCronUpdate = (payload: unknown) => {
      scheduleFlush(normalizeCronPayload(payload as any));
    };

    const onProveedorProduct = (data: ProductI) => {
      scheduleFlush([normalizeProveedorProduct(data)]);
    };

    const onUpdateCart = (data: {
      idProduct: number | string;
      price?: number | string;
      stock?: number | string;
    }) => {
      scheduleFlush([normalizeCartSocketUpdate(data)]);
    };

    const onPagosStockDecrement = (
      dataSocket: { idProduct: number; stock: number }[],
    ) => {
      if (!Array.isArray(dataSocket)) return;

      let cartSnapshot: ProductI[] = [];

      setDataCart((prev) => {
        cartSnapshot = prev.map((item) => {
          const match = dataSocket.find(
            (row) => Number(row.idProduct) === Number(item.idProduct),
          );
          if (!match) return item;
          const sold = Math.max(0, Number(match.stock) || 0);
          const nextStock = Math.max(0, Number(item.stock) - sold);
          return applyCatalogLiveUpdate(item, {
            idProduct: Number(item.idProduct),
            stock: nextStock,
            source: "pagos",
          });
        });
        return cartSnapshot;
      });

      setCartFetchCache(cartSnapshot);

      setBuyNowProduct((prev) => {
        if (!prev) return prev;
        const match = dataSocket.find(
          (row) => Number(row.idProduct) === Number(prev.idProduct),
        );
        if (!match) return prev;
        const sold = Math.max(0, Number(match.stock) || 0);
        return applyCatalogLiveUpdate(prev, {
          idProduct: Number(prev.idProduct),
          stock: Math.max(0, Number(prev.stock) - sold),
          source: "pagos",
        });
      });

      notifyCatalogLiveSync({
        updates: dataSocket.map((row) => ({
          idProduct: Number(row.idProduct),
          source: "pagos" as const,
        })),
        affectedProducts: [],
        cartSnapshot,
      });
    };

    const cronSocket = socketCron.current;
    const proveedorSocket = socketServer.current;
    const pagosSocket = socketPagos.current;

    cronSocket?.on("updatedStockCron", onCronUpdate);
    proveedorSocket?.on("updateProduct", onProveedorProduct);
    proveedorSocket?.on("updateProductComponent", onProveedorProduct);
    proveedorSocket?.on("updateCart", onUpdateCart);
    pagosSocket?.on("updatedStock", onPagosStockDecrement);

    return () => {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
      }
      cronSocket?.off("updatedStockCron", onCronUpdate);
      proveedorSocket?.off("updateProduct", onProveedorProduct);
      proveedorSocket?.off("updateProductComponent", onProveedorProduct);
      proveedorSocket?.off("updateCart", onUpdateCart);
      pagosSocket?.off("updatedStock", onPagosStockDecrement);
    };
  }, [
    socketCron,
    socketServer,
    socketPagos,
    setDataCart,
    setBuyNowProduct,
    setDataFavorites,
    setDataProducts,
  ]);
}
