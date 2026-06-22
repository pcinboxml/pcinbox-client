"use client";

import { useEffect, useRef, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "./globalContext";
import {
  CHECKOUT_STORAGE_KEYS,
  clearCheckoutStorageLocal,
  resetCheckoutProgressLocal,
  DEFAULT_PROGRESS_PAY,
  DEFAULT_PROGRESS_PAY2,
  safeParseJson,
  startBuyNowFlow,
  startCartCheckoutFlow,
  type CheckoutMode,
  type ClearCheckoutOptions,
} from "../utils/checkoutStorage";
import {
  persistSanitizedProgressPay2,
  readBuyNowRefFromStorage,
  filterDataPurchaseByGroupKeys,
  getApiDataPurchase,
  getSanitizedProgressPay2FromStorage,
} from "../utils/checkoutPersistence";
import {
  sanitizeProgressPay2,
  type StoredProgressPay2,
} from "../utils/checkoutSanitize";
import { resetCartSummary } from "../utils/cartSync";
import useProveedores from "./proveedores/useProveedores";
import { normalizeProductFromApi } from "../utils/jsonSafe";
import {
  invalidateDeliveryAfterCartChange,
  isActiveCheckoutBeyondDelivery,
  hasDeliveryRelevantCartChange,
  detectCartSnapshotChanges,
  normalizeProductsSnapshot,
  getDeliveryGroupKeysFromProducts,
} from "../utils/checkoutValidation";
import { syncCheckoutProductsSnapshot } from "../utils/checkoutStorage";

interface progressPayI {
  optionSend: {
    name?: string;
    address?: number;
    costo?: any;
    storeIdDico?: any;
  };
  methodPay: {
    name: string;
    typeMethod?: string;
    idCard?: any;
  };
}

interface progressPayI2 extends StoredProgressPay2 {}

const useStorage = () => {
  const { setDataCart, setBuyNowProduct, setCartSummary } = useTheContext();
  const { requestGetProveedor } = useProveedores();
  const [dataCartStorege, setDataCartStorege] = useState<ProductI[]>([]);
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>("cart");

  const [progressPay, setProgressPay] = useState<progressPayI>(DEFAULT_PROGRESS_PAY);
  const [progressPay2, setProgressPay2] =
    useState<progressPayI2>(DEFAULT_PROGRESS_PAY2);

  const requestGetProveedorRef = useRef(requestGetProveedor);
  const setBuyNowProductRef = useRef(setBuyNowProduct);

  useEffect(() => {
    requestGetProveedorRef.current = requestGetProveedor;
    setBuyNowProductRef.current = setBuyNowProduct;
  });

  useEffect(() => {
    try {
      const stored = localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setProgressPay((prev) => ({
          ...prev,
          ...parsed,
          optionSend: { ...prev.optionSend, ...parsed.optionSend },
          methodPay: { ...prev.methodPay, ...parsed.methodPay },
        }));
      }
    } catch (error) {
      console.error("Error parsing progressPay from localStorage:", error);
    }

    try {
      const stored2 = localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2);
      if (stored2) {
        setProgressPay2(sanitizeProgressPay2(JSON.parse(stored2)));
      }
    } catch (error) {
      console.error("Error parsing progressPay2 from localStorage:", error);
    }

    // Carrito autenticado: precios vienen del servidor (getCart), no de localStorage.

    const mode = localStorage.getItem(
      CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE,
    ) as CheckoutMode;
    setCheckoutMode(mode === "buy_now" ? "buy_now" : "cart");

    const buyNowRef = readBuyNowRefFromStorage();
    if (mode === "buy_now" && buyNowRef) {
      (async () => {
        try {
          const resp = await requestGetProveedorRef.current(
            `/getProduct/${buyNowRef.idProduct}`,
          );
          const product = resp?.data?.data;
          if (product) {
            setBuyNowProductRef.current(
              normalizeProductFromApi({
                ...product,
                quantity: buyNowRef.quantity,
                storeId: buyNowRef.storeId ?? product.storeId,
              }),
            );
          }
        } catch {
          setBuyNowProductRef.current(null);
        }
      })();
    }
    // Hidratación de localStorage: solo al montar (evita bucle con requestGetProveedor).
  }, []);

  const handleWriteStorageProgressPay = (obj: Partial<progressPayI>) => {
    const prevStorage = safeParseJson<progressPayI>(
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY),
      progressPay,
    );

    const mergedOptionSend = { ...prevStorage.optionSend, ...obj.optionSend };
    delete (mergedOptionSend as { costo?: unknown }).costo;

    const updated: progressPayI = {
      optionSend: mergedOptionSend,
      methodPay: { ...prevStorage.methodPay, ...obj.methodPay },
    };

    setProgressPay(updated);
    localStorage.setItem(
      CHECKOUT_STORAGE_KEYS.PROGRESS_PAY,
      JSON.stringify(updated),
    );
  };

  const handleWriteStorageProgressPay2 = (obj: Partial<progressPayI2> & {
    replaceDataPurchase?: boolean;
  }) => {
    const updated = persistSanitizedProgressPay2({
      dataPurchase: obj.dataPurchase as Record<string, unknown> | undefined,
      pay: obj.pay,
      meta: obj.meta,
      replaceDataPurchase:
        obj.replaceDataPurchase ?? obj.dataPurchase !== undefined,
    });
    setProgressPay2(updated);
  };

  const handleWriteStorageDataCart = (updatedCart: ProductI[]) => {
    const previousSnapshot = normalizeProductsSnapshot(dataCartStorege);
    const nextSnapshot = normalizeProductsSnapshot(updatedCart);

    setDataCartStorege(updatedCart);
    setDataCart(updatedCart);

    if (
      isActiveCheckoutBeyondDelivery() &&
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE) === "cart" &&
      hasDeliveryRelevantCartChange(previousSnapshot, nextSnapshot)
    ) {
      invalidateDeliveryAfterCartChange(updatedCart);
      setProgressPay2(DEFAULT_PROGRESS_PAY2);
      setProgressPay(DEFAULT_PROGRESS_PAY);
    } else if (
      isActiveCheckoutBeyondDelivery() &&
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE) === "cart" &&
      detectCartSnapshotChanges(previousSnapshot, nextSnapshot)
    ) {
      syncCheckoutProductsSnapshot(
        updatedCart.map((p) => ({
          idProduct: p.idProduct,
          quantity: Number(p.quantity),
          storeId: p.storeId ?? null,
          providerId: p.providerId ?? null,
        })),
      );

      const activeGroupKeys = getDeliveryGroupKeysFromProducts(nextSnapshot);
      const currentProgress = getSanitizedProgressPay2FromStorage();
      const prunedDataPurchase = filterDataPurchaseByGroupKeys(
        getApiDataPurchase(currentProgress.dataPurchase),
        activeGroupKeys,
      );

      if (
        Object.keys(prunedDataPurchase).length !==
        Object.keys(currentProgress.dataPurchase).length
      ) {
        const updatedProgress = persistSanitizedProgressPay2({
          dataPurchase: prunedDataPurchase,
          replaceDataPurchase: true,
        });
        setProgressPay2(updatedProgress);
      }
    }
  };

  const handleRemoveStorageDataCart = () => {
    setDataCartStorege([]);
    setDataCart([]);
    resetCartSummary(setCartSummary);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
  };

  const activateBuyNow = (product: ProductI) => {
    startBuyNowFlow(product);
    setBuyNowProduct(product);
    setCheckoutMode("buy_now");
  };

  const activateCartCheckout = () => {
    startCartCheckoutFlow();
    setBuyNowProduct(null);
    setCheckoutMode("cart");
  };

  const clearBuyNow = () => {
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.BUY_NOW);
    setBuyNowProduct(null);
    if (checkoutMode === "buy_now") {
      setCheckoutMode("cart");
      localStorage.setItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE, "cart");
    }
  };

  /**
   * Limpieza completa post-pago o al abandonar checkout.
   * Sincroniza localStorage + estado React.
   */
  const clearCheckoutState = (options?: ClearCheckoutOptions) => {
    clearCheckoutStorageLocal(options);
    setProgressPay(DEFAULT_PROGRESS_PAY);
    setProgressPay2(DEFAULT_PROGRESS_PAY2);
    setCheckoutMode("cart");
    setBuyNowProduct(null);

    if (options?.clearCart !== false) {
      setDataCartStorege([]);
      setDataCart([]);
    }
  };

  /** Limpia envío/pago/pasos sin vaciar el carrito (nueva compra). */
  const resetCheckoutProgress = () => {
    resetCheckoutProgressLocal();
    setProgressPay(DEFAULT_PROGRESS_PAY);
    setProgressPay2(DEFAULT_PROGRESS_PAY2);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT);
  };

  return {
    progressPay,
    progressPay2,
    dataCartStorege,
    handleWriteStorageProgressPay,
    handleWriteStorageProgressPay2,
    handleWriteStorageDataCart,
    handleRemoveStorageDataCart,
    clearCheckoutState,
    resetCheckoutProgress,
    activateBuyNow,
    activateCartCheckout,
    clearBuyNow,
    checkoutMode,
    setCheckoutMode,
  };
};

export default useStorage;
