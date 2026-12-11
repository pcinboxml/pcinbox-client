"use client";

import { useCallback, useRef, useState } from "react";
import useService from "../services/useService";
import ProductI from "../interfaces/products/product.interface";
import {
  getCheckoutDraftCached,
  invalidateCheckoutDraftCache,
  mergeCheckoutDraftCache,
  setCheckoutDraftCache,
} from "../utils/checkoutDraftCache";
import { hasAuthToken } from "../utils/authStorage";
import { isSessionExpiredHandled } from "../utils/authSessionGuard";

export type DeliveryGroupSelection = {
  shipping_method: string;
  idAddress?: number | null;
  wantsInsurance?: "si" | "no" | null;
};

export type CheckoutDraft = {
  checkoutMode?: "cart" | "buy_now";
  checkoutStep?: number;
  buyNow?: {
    idProduct: string | number;
    quantity: number;
    storeId?: number | null;
  } | null;
  deliveryGroups?: Record<string, DeliveryGroupSelection>;
  paymentMethod?: {
    id?: number;
    name?: string;
    typeMethod?: string;
    idCard?: string | number | null;
  } | null;
};

/** Partial para saveDraft: `null` en entrega/pago = resetear (no merge). */
export type CheckoutDraftPatch = Omit<
  CheckoutDraft,
  "deliveryGroups" | "paymentMethod"
> & {
  deliveryGroups?: Record<string, DeliveryGroupSelection> | null;
  paymentMethod?: CheckoutDraft["paymentMethod"] | null;
};

export type CheckoutSummary = {
  draft: CheckoutDraft | null;
  products: ProductI[];
  dataPurchase: Record<string, any>;
  subtotal: number;
  shippingTotal: number;
  total: number;
  paymentMethod: CheckoutDraft["paymentMethod"];
  needsDeliveryConfig?: boolean;
  message?: string;
};

export default function useCheckoutDraft() {
  const { requestGet, requestPost, requestDelete } = useService();
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const summaryFetchKeyRef = useRef<string | null>(null);
  const summaryEpochRef = useRef(0);
  const summaryInFlightRef = useRef<Promise<CheckoutSummary | null> | null>(
    null,
  );
  const saveDraftInFlightRef = useRef(false);
  const summaryRef = useRef<CheckoutSummary | null>(null);
  summaryRef.current = summary;

  const saveDraft = useCallback(
    async (partial: CheckoutDraftPatch) => {
      if (saveDraftInFlightRef.current) return undefined;
      saveDraftInFlightRef.current = true;
      setSavingDraft(true);
      try {
        mergeCheckoutDraftCache(partial);
        const resp = await requestPost(partial, "/checkout/saveDraft", {
          suppressErrorModal: true,
        });
        const data = resp?.data?.data as CheckoutDraft | undefined;
        if (data) {
          setCheckoutDraftCache(data);
        } else {
          invalidateCheckoutDraftCache();
        }
        return data;
      } finally {
        saveDraftInFlightRef.current = false;
        setSavingDraft(false);
      }
    },
    [requestPost],
  );

  const getDraft = useCallback(
    async (options?: { force?: boolean }) => {
      if (isSessionExpiredHandled() || !hasAuthToken()) {
        return null;
      }

      return getCheckoutDraftCached(async () => {
        const resp = await requestGet("/checkout/getDraft", false);
        return (resp?.data?.data ?? null) as CheckoutDraft | null;
      }, options);
    },
    [requestGet],
  );

  const clearDraft = useCallback(async () => {
    await requestDelete("/checkout/clearDraft");
    invalidateCheckoutDraftCache();
    setSummary(null);
    summaryFetchKeyRef.current = null;
  }, [requestDelete]);

  const fetchInsuranceCost = useCallback(
    async (subtotal: number) => {
      const resp = await requestPost({ subtotal }, "/checkout/calculateInsurance");
      return Number(resp?.data?.data?.cost ?? 0);
    },
    [requestPost],
  );

  const fetchZoneShippingCost = useCallback(
    async (idAddress: number) => {
      const resp = await requestPost(
        { idAddress },
        "/checkout/calculateZoneShipping",
      );
      return Number(resp?.data?.data?.cost ?? 0);
    },
    [requestPost],
  );

  const fetchVolumetricQuote = useCallback(
    async (products: ProductI[]) => {
      const resp = await requestPost({ products }, "/checkout/calculateVolumetric");
      return resp?.data?.data as {
        tarifa: { max: number; price: number } | null;
        pesoVolumetrico: number;
        excede: boolean;
        price: number;
      };
    },
    [requestPost],
  );

  const fetchGroupQuote = useCallback(
    async (products: ProductI[], selection: DeliveryGroupSelection) => {
      const resp = await requestPost(
        { products, selection },
        "/checkout/calculateGroupQuote",
      );
      return resp?.data?.data as {
        shippingCost: number;
        insuranceCost: number;
        totalExtra: number;
      };
    },
    [requestPost],
  );

  const fetchSummary = useCallback(
    async (products?: ProductI[]) => {
      if (isSessionExpiredHandled() || !hasAuthToken()) {
        return null;
      }

      const key =
        products
          ?.map(
            (p) =>
              `${p.idProduct}:${p.quantity}:${p.storeId ?? ""}:${p.price ?? ""}`,
          )
          .join("|") ?? "__empty__";

      if (summaryFetchKeyRef.current === key && summaryRef.current) {
        return summaryRef.current;
      }

      if (summaryInFlightRef.current && summaryFetchKeyRef.current === key) {
        return summaryInFlightRef.current;
      }

      const epoch = ++summaryEpochRef.current;
      summaryFetchKeyRef.current = key;
      setLoadingSummary(true);
      setSummaryError("");

      const task = (async () => {
        const stillCurrent = () =>
          summaryEpochRef.current === epoch &&
          summaryFetchKeyRef.current === key;
        try {
          const resp = await requestPost(
            products ? { products } : {},
            "/checkout/summary",
            { suppressErrorModal: true },
          );
          if (!stillCurrent()) return summaryRef.current;
          if (resp?.status === 200) {
            const data = resp.data.data as CheckoutSummary;
            setSummary(data);
            setSummaryError("");
            return data;
          }
          setSummary(null);
          setSummaryError(
            "No pudimos calcular el total de tu compra. Revisa entrega y productos e intenta de nuevo.",
          );
        } catch {
          if (!stillCurrent()) return summaryRef.current;
          setSummary(null);
          setSummaryError(
            "No pudimos calcular el total de tu compra. Revisa tu conexión e intenta de nuevo.",
          );
          return null;
        } finally {
          if (summaryEpochRef.current === epoch) {
            summaryInFlightRef.current = null;
            setLoadingSummary(false);
          }
        }
        return null;
      })();

      summaryInFlightRef.current = task;
      return task;
    },
    [requestPost],
  );

  const buildPaymentPayload = useCallback(
    async (options?: { requiredFactura?: boolean; products?: ProductI[] }) => {
      const resp = await requestPost(
        {
          requiredFactura: options?.requiredFactura ?? false,
          products: options?.products,
        },
        "/checkout/buildPayment",
      );
      return resp?.status === 200 ? resp.data.data : null;
    },
    [requestPost],
  );

  return {
    summary,
    summaryError,
    loadingSummary,
    savingDraft,
    saveDraft,
    getDraft,
    clearDraft,
    fetchInsuranceCost,
    fetchZoneShippingCost,
    fetchVolumetricQuote,
    fetchGroupQuote,
    fetchSummary,
    buildPaymentPayload,
  };
}
