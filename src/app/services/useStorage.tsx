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
  type ClearCheckoutOptions,
} from "../utils/checkoutStorage";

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

type CheckoutMode = "cart" | "buy_now";

const useStorage = () => {
  const { setDataCart, setBuyNowProduct } = useTheContext();
  const [dataCartStorege, setDataCartStorege] = useState<ProductI[]>([]);
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>("cart");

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

    try {
      const stored3 = localStorage.getItem(CHECKOUT_STORAGE_KEYS.DATA_CART);
      if (stored3) {
        const parsed3 = JSON.parse(stored3);
        if (Array.isArray(parsed3)) {
          setDataCartStorege(parsed3);
          setDataCart(parsed3);
        }
      }
    } catch (error) {
      console.error("Error parsing dataCartStorage from localStorage:", error);
    }

    try {
      const storageBuyNowProduct = localStorage.getItem(
        CHECKOUT_STORAGE_KEYS.BUY_NOW,
      );
      const mode = localStorage.getItem(
        CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE,
      ) as CheckoutMode;

      setCheckoutMode(mode || "cart");

      if (storageBuyNowProduct) {
        const parsed4 = JSON.parse(storageBuyNowProduct);
        setBuyNowProduct(parsed4);
      }
    } catch (error) {
      console.log("Error parsing buyNow", error);
    }
  }, [setDataCart, setBuyNowProduct]);

  const handleWriteStorageProgressPay = (obj: Partial<progressPayI>) => {
    const stored = localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY);
    const prevStorage = stored ? JSON.parse(stored) : progressPay;

    const updated: progressPayI = {
      optionSend: { ...prevStorage.optionSend, ...obj.optionSend },
      methodPay: { ...prevStorage.methodPay, ...obj.methodPay },
    };

    setProgressPay(updated);
    localStorage.setItem(
      CHECKOUT_STORAGE_KEYS.PROGRESS_PAY,
      JSON.stringify(updated),
    );
  };

  const handleWriteStorageProgressPay2 = (obj: Partial<progressPayI2>) => {
    const stored = localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2);
    const prevStorage = stored ? JSON.parse(stored) : progressPay2;

    const updated: progressPayI2 = {
      dataPurchase: { ...prevStorage.dataPurchase, ...obj?.dataPurchase },
      pay: { ...prevStorage?.pay, ...obj?.pay },
      meta: { ...prevStorage?.meta, ...obj?.meta },
    };

    setProgressPay2(updated);
    localStorage.setItem(
      CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2,
      JSON.stringify(updated),
    );
  };

  const handleWriteStorageDataCart = (updatedCart: ProductI[]) => {
    setDataCartStorege(updatedCart);
    localStorage.setItem(
      CHECKOUT_STORAGE_KEYS.DATA_CART,
      JSON.stringify(updatedCart),
    );
    setDataCart(updatedCart);
  };

  const handleRemoveStorageDataCart = () => {
    setDataCartStorege([]);
    setDataCart([]);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART);
    localStorage.removeItem(CHECKOUT_STORAGE_KEYS.DATA_CART_LEGACY);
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
    checkoutMode,
    setCheckoutMode,
  };
};

export default useStorage;
