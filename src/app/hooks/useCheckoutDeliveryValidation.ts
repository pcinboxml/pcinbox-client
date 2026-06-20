"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import ProductI from "../interfaces/products/product.interface";
import { normalizeProductsFromApi } from "../utils/jsonSafe";
import {
  getDataPurchaseFromStorage,
  hasDeliveryRelevantCartChange,
  hydrateStoredProductsSnapshot,
  normalizeProductsSnapshot,
  parseStoredProductsSnapshot,
  type DeliveryValidationIssue,
  type ProductSnapshot,
} from "../utils/checkoutValidation";
import {
  getApiDataPurchase,
  filterDataPurchaseByGroupKeys,
} from "../utils/checkoutPersistence";
import { CHECKOUT_STORAGE_KEYS, safeParseJson } from "../utils/checkoutStorage";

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
  const requestSeqRef = useRef(0);
  const lastValidatedKeyRef = useRef("");

  const products = productsToShow || [];

  const dataPurchase = useMemo(
    () =>
      getApiDataPurchase(
        (progressPay2?.dataPurchase as Record<string, unknown> | undefined) ||
          getDataPurchaseFromStorage(),
      ),
    [progressPay2?.dataPurchase],
  );

  const productsKey = useMemo(
    () => JSON.stringify(normalizeProductsSnapshot(products)),
    [products],
  );

  const dataPurchaseKey = useMemo(
    () => JSON.stringify(dataPurchase),
    [dataPurchase],
  );

  const validationInputKey = useMemo(
    () => `${productsKey}::${dataPurchaseKey}`,
    [productsKey, dataPurchaseKey],
  );

  const currentSnapshot = useMemo(
    () => normalizeProductsSnapshot(products),
    [productsKey, products],
  );

  const storedSnapshot = hydrateStoredProductsSnapshot(
    parseStoredProductsSnapshot(
      safeParseJson<ProductSnapshot[]>(
        typeof window !== "undefined"
          ? localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT)
          : null,
        [],
      ),
    ),
    currentSnapshot,
  );

  const cartChanged = hasDeliveryRelevantCartChange(
    storedSnapshot,
    currentSnapshot,
  );

  const needsReconfigureDelivery = checkoutMode === "cart" && cartChanged;

  const filteredDataPurchase = useMemo(() => {
    if (!delivery.groups.length) {
      return dataPurchase;
    }

    return filterDataPurchaseByGroupKeys(
      dataPurchase,
      delivery.groups.map((group) => group.groupKey),
    );
  }, [dataPurchase, delivery.groups]);

  const groupKeysKey = useMemo(
    () =>
      delivery.groups
        .map((group) => group.groupKey)
        .sort()
        .join("|"),
    [delivery.groups],
  );

  const quoteRequestKey = useMemo(
    () => `${validationInputKey}::${groupKeysKey}`,
    [validationInputKey, groupKeysKey],
  );

  useEffect(() => {
    if (!productsKey || productsKey === "[]") {
      setDelivery(EMPTY_DELIVERY);
      lastValidatedKeyRef.current = "";
      return;
    }

    if (lastValidatedKeyRef.current === validationInputKey) {
      return;
    }

    let cancelled = false;
    const seq = ++requestSeqRef.current;

    setLoadingDelivery(true);

    (async () => {
      try {
        const resp = await requestPostPagos(
          {
            dataProduct: normalizeProductsFromApi(products),
            dataPurchase,
          },
          "/checkout/delivery-validate",
        );

        if (cancelled || seq !== requestSeqRef.current) {
          return;
        }

        if (resp.status === 200 && resp.data?.data) {
          setDelivery({
            valid: Boolean(resp.data.data.valid),
            groups: (resp.data.data.groups || []) as CheckoutProductGroup[],
            issues: (resp.data.data.issues || []) as DeliveryValidationIssue[],
          });
        } else {
          setDelivery(EMPTY_DELIVERY);
        }

        lastValidatedKeyRef.current = validationInputKey;
      } catch {
        if (!cancelled && seq === requestSeqRef.current) {
          setDelivery(EMPTY_DELIVERY);
          lastValidatedKeyRef.current = validationInputKey;
        }
      } finally {
        if (!cancelled && seq === requestSeqRef.current) {
          setLoadingDelivery(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [validationInputKey, productsKey, dataPurchase, products, requestPostPagos]);

  const deliveryPending =
    loadingDelivery && !delivery.valid && delivery.groups.length === 0;

  return {
    ...delivery,
    cartChanged,
    needsReconfigureDelivery,
    dataPurchase: filteredDataPurchase,
    loadingDelivery,
    deliveryPending,
    quoteRequestKey,
  };
}

export default useCheckoutDeliveryValidation;
