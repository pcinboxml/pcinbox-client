"use client";

import { useEffect, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "./globalContext";
import {
  CHECKOUT_STORAGE_KEYS,
  clearCheckoutStorageLocal,
  resetCheckoutProgressLocal,
  DEFAULT_PROGRESS_PAY,
  DEFAULT_PROGRESS_PAY2,
  safeParseJson,
  safeSetJson,
  startBuyNowFlow,
  startCartCheckoutFlow,
  persistCartProducts,
  type CheckoutMode,
  type ClearCheckoutOptions,
} from "../utils/checkoutStorage";
import {
  invalidateDeliveryAfterCartChange,
  isActiveCheckoutBeyondDelivery,
  hasDeliveryRelevantCartChange,
  normalizeProductsSnapshot,
} from "../utils/checkoutValidation";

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

interface progressPayI2 {
  dataPurchase?: Record<string, unknown>;
  pay?: {
    id?: any;
    name?: any;
  };
  meta?: {
    storeIdDico?: number;
  };
}

type CheckoutModeLocal = CheckoutMode;

const useStorage = () => {
  const { setDataCart, setBuyNowProduct } = useTheContext();
  const [dataCartStorege, setDataCartStorege] = useState<ProductI[]>([]);
  const [checkoutMode, setCheckoutMode] = useState<CheckoutModeLocal>("cart");

  const [progressPay, setProgressPay] = useState<progressPayI>(DEFAULT_PROGRESS_PAY);
  const [progressPay2, setProgressPay2] =
    useState<progressPayI2>(DEFAULT_PROGRESS_PAY2);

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
        const parsed2 = JSON.parse(stored2);
        setProgressPay2((prev2) => ({
          ...prev2,
          ...parsed2,
          dataPurchase: { ...prev2.dataPurchase, ...parsed2?.dataPurchase },
          pay: { ...prev2?.pay, ...parsed2?.pay },
        }));
      }
    } catch (error) {
      console.error("Error parsing progressPay2 from localStorage:", error);
    }

    let cartFromStorage: ProductI[] = [];

    try {
      const stored3 = localStorage.getItem(CHECKOUT_STORAGE_KEYS.DATA_CART);
      if (stored3) {
        const parsed3 = JSON.parse(stored3);
        if (Array.isArray(parsed3)) {
          cartFromStorage = parsed3;
          setDataCartStorege(parsed3);
          setDataCart(parsed3);
        }
      }
    } catch (error) {
      console.error("Error parsing dataCartStorage from localStorage:", error);
    }

    // Migrar legacy dataCart → dataCartStorage (una sola vez)
    try {
      const legacy = localStorage.getItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
      if (legacy && cartFromStorage.length === 0) {
        const parsedLegacy = JSON.parse(legacy);
        if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
          cartFromStorage = parsedLegacy;
          setDataCartStorege(parsedLegacy);
          setDataCart(parsedLegacy);
          persistCartProducts(parsedLegacy);
          localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
        }
      }
    } catch {
      localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
    }

    try {
      const storageBuyNowProduct = localStorage.getItem(
        CHECKOUT_STORAGE_KEYS.BUY_NOW,
      );
      const mode = localStorage.getItem(
        CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE,
      ) as CheckoutModeLocal;

      const resolvedMode = mode === "buy_now" ? "buy_now" : "cart";

      if (storageBuyNowProduct && resolvedMode === "buy_now") {
        const parsed4 = JSON.parse(storageBuyNowProduct);
        setBuyNowProduct(parsed4);
        setCheckoutMode("buy_now");
      } else if (storageBuyNowProduct && cartFromStorage.length > 0) {
        localStorage.removeItem(CHECKOUT_STORAGE_KEYS.BUY_NOW);
        setBuyNowProduct(null);
        setCheckoutMode("cart");
        localStorage.setItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE, "cart");
      } else if (storageBuyNowProduct) {
        const parsed4 = JSON.parse(storageBuyNowProduct);
        setBuyNowProduct(parsed4);
        setCheckoutMode("buy_now");
        localStorage.setItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE, "buy_now");
      } else {
        setCheckoutMode(resolvedMode);
      }
    } catch (error) {
      console.log("Error parsing buyNow", error);
    }
  }, [setDataCart, setBuyNowProduct]);

  const handleWriteStorageProgressPay = (obj: Partial<progressPayI>) => {
    const prevStorage = safeParseJson<progressPayI>(
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY),
      progressPay,
    );

    const updated: progressPayI = {
      optionSend: { ...prevStorage.optionSend, ...obj.optionSend },
      methodPay: { ...prevStorage.methodPay, ...obj.methodPay },
    };

    setProgressPay(updated);
    safeSetJson(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY, updated);
  };

  const handleWriteStorageProgressPay2 = (obj: Partial<progressPayI2>) => {
    const prevStorage = safeParseJson<progressPayI2>(
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2),
      progressPay2,
    );

    const updated: progressPayI2 = {
      dataPurchase: { ...prevStorage.dataPurchase, ...obj?.dataPurchase },
      pay: { ...prevStorage?.pay, ...obj?.pay },
      meta: { ...prevStorage?.meta, ...obj?.meta },
    };

    setProgressPay2(updated);
    safeSetJson(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2, updated);
  };

  const handleWriteStorageDataCart = (updatedCart: ProductI[]) => {
    const previousSnapshot = normalizeProductsSnapshot(dataCartStorege);
    const nextSnapshot = normalizeProductsSnapshot(updatedCart);

    setDataCartStorege(updatedCart);
    safeSetJson(CHECKOUT_STORAGE_KEYS.DATA_CART, updatedCart);
    setDataCart(updatedCart);

    if (
      isActiveCheckoutBeyondDelivery() &&
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE) === "cart" &&
      hasDeliveryRelevantCartChange(previousSnapshot, nextSnapshot)
    ) {
      invalidateDeliveryAfterCartChange(updatedCart);
      setProgressPay2(DEFAULT_PROGRESS_PAY2);
      setProgressPay(DEFAULT_PROGRESS_PAY);
    }
  };

  const handleRemoveStorageDataCart = () => {
    setDataCartStorege([]);
    setDataCart([]);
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
