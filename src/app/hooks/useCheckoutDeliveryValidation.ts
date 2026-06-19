"use client";

import { useMemo } from "react";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import {
  detectCartSnapshotChanges,
  detectNewDeliveryGroups,
  getDataPurchaseFromStorage,
  hasDeliveryRelevantCartChange,
  normalizeProductsSnapshot,
  validateDeliveryConfiguration,
  type ProductSnapshot,
} from "../utils/checkoutValidation";
import { CHECKOUT_STORAGE_KEYS, safeParseJson } from "../utils/checkoutStorage";

export function useCheckoutDeliveryValidation() {
  const { productsToShow } = useService();
  const { progressPay2, checkoutMode } = useStorage();

  return useMemo(() => {
    const products = productsToShow || [];
    const dataPurchase =
      (progressPay2?.dataPurchase as Record<string, unknown> | undefined) ||
      getDataPurchaseFromStorage();

    const delivery = validateDeliveryConfiguration(products, dataPurchase);

    const currentSnapshot = normalizeProductsSnapshot(products);
    const storedSnapshot = safeParseJson<ProductSnapshot[]>(
      typeof window !== "undefined"
        ? localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT)
        : null,
      [],
    );

    const cartChanged = hasDeliveryRelevantCartChange(
      storedSnapshot,
      currentSnapshot,
    );
    const newGroups = detectNewDeliveryGroups(storedSnapshot, currentSnapshot);

    const needsReconfigureDelivery =
      checkoutMode === "cart" &&
      (cartChanged || newGroups || !delivery.valid);

    return {
      ...delivery,
      cartChanged,
      newGroups,
      needsReconfigureDelivery,
      dataPurchase,
    };
  }, [productsToShow, progressPay2?.dataPurchase, checkoutMode]);
}

export default useCheckoutDeliveryValidation;
