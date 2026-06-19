"use client";

import { useCallback, useEffect, useState } from "react";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import ProductI from "../interfaces/products/product.interface";
import {
  detectCartSnapshotChanges,
  detectNewDeliveryGroups,
  getDataPurchaseFromStorage,
  hasDeliveryRelevantCartChange,
  normalizeProductsSnapshot,
  type DeliveryValidationIssue,
  type ProductSnapshot,
} from "../utils/checkoutValidation";
import { getApiDataPurchase } from "../utils/checkoutPersistence";
import {
  CHECKOUT_STORAGE_KEYS,
  safeParseJson,
} from "../utils/checkoutStorage";

export type CheckoutProductGroup = {
  groupKey: string;
  storeId: string;
  providerId: number;
  label: string;
  subtotal: number;
  products: ProductI[];
};

const EMPTY_DELIVERY = {
  valid: false,
  groups: [] as CheckoutProductGroup[],
  issues: [] as DeliveryValidationIssue[],
};

export function useCheckoutDeliveryValidation() {
  const { productsToShow } = useService();
  const { progressPay2, checkoutMode } = useStorage();
  const { requestPostPagos } = usePasarelaDePagos();
  const [delivery, setDelivery] = useState(EMPTY_DELIVERY);
  const [loadingDelivery, setLoadingDelivery] = useState(false);

  const products = productsToShow || [];
  const dataPurchase = getApiDataPurchase(
    (progressPay2?.dataPurchase as Record<string, unknown> | undefined) ||
      getDataPurchaseFromStorage(),
  );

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
    checkoutMode === "cart" && (cartChanged || newGroups || !delivery.valid);

  const refreshDeliveryValidation = useCallback(async () => {
    if (!products.length) {
      setDelivery(EMPTY_DELIVERY);
      return EMPTY_DELIVERY;
    }

    setLoadingDelivery(true);
    try {
      const resp = await requestPostPagos(
        { dataProduct: products, dataPurchase },
        "/checkout/delivery-validate",
      );

      if (resp.status === 200 && resp.data?.data) {
        const next = {
          valid: Boolean(resp.data.data.valid),
          groups: (resp.data.data.groups || []) as CheckoutProductGroup[],
          issues: (resp.data.data.issues || []) as DeliveryValidationIssue[],
        };
        setDelivery(next);
        return next;
      }

      setDelivery(EMPTY_DELIVERY);
      return EMPTY_DELIVERY;
    } catch {
      setDelivery(EMPTY_DELIVERY);
      return EMPTY_DELIVERY;
    } finally {
      setLoadingDelivery(false);
    }
  }, [dataPurchase, products, requestPostPagos]);

  useEffect(() => {
    refreshDeliveryValidation();
  }, [refreshDeliveryValidation]);

  return {
    ...delivery,
    cartChanged,
    newGroups,
    needsReconfigureDelivery,
    dataPurchase,
    loadingDelivery,
    refreshDeliveryValidation,
  };
}

export default useCheckoutDeliveryValidation;
