"use client";

import { useCallback, useState } from "react";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import ProductI from "../interfaces/products/product.interface";
import { buildDeliveryGroupKey } from "../utils/checkoutPurchase";
import { normalizeProductsFromApi } from "../utils/jsonSafe";

export type ShippingMethodEligibility = {
  available: boolean;
  estimatedCost?: number | null;
  exceeded?: boolean;
  volumetricKg?: number;
  minOrder?: number;
  reason?: string;
};

export type GroupShippingEligibility = {
  providerId: number;
  storeId: string;
  subtotal: number;
  volumetricKg: number;
  methods: {
    sucursal: ShippingMethodEligibility;
    envioLeon: ShippingMethodEligibility;
    paqueteexpress: ShippingMethodEligibility;
    estafeta: ShippingMethodEligibility;
    digital?: ShippingMethodEligibility;
  };
  insuranceAvailable: boolean;
};

export type DeliveryProductGroup = {
  groupKey: string;
  storeId: string;
  providerId: number;
  label: string;
  subtotal: number;
  products: ProductI[];
};

export function buildCheckoutGroupKey(group: {
  groupKey?: string;
  storeId?: string | number | null;
  providerId?: string | number | null;
}) {
  return (
    group.groupKey ??
    buildDeliveryGroupKey(group.storeId, group.providerId)
  );
}

export function useCheckoutQuote() {
  const { requestPostPagos } = usePasarelaDePagos();
  const [quote, setQuote] = useState({
    productSubtotal: 0,
    shippingTotal: 0,
    insuranceTotal: 0,
    grandTotal: 0,
    groups: {} as Record<string, unknown>,
  });
  const [eligibility, setEligibility] = useState<
    Record<string, GroupShippingEligibility>
  >({});
  const [deliveryGroups, setDeliveryGroups] = useState<DeliveryProductGroup[]>(
    [],
  );
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [loadingEligibility, setLoadingEligibility] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const fetchEligibility = useCallback(
    async (dataProduct: ProductI[] | null | undefined) => {
      if (!dataProduct?.length) {
        setEligibility({});
        setDeliveryGroups([]);
        return {};
      }

      const safeProducts = normalizeProductsFromApi(dataProduct);

      setLoadingEligibility(true);
      try {
        const resp = await requestPostPagos(
          { dataProduct: safeProducts },
          "/checkout/eligibility",
        );
        if (resp.status === 200 && resp.data?.data?.eligibility) {
          setEligibility(resp.data.data.eligibility);
          setDeliveryGroups(resp.data.data.groups || []);
          return resp.data.data.eligibility as Record<
            string,
            GroupShippingEligibility
          >;
        }
        setEligibility({});
        setDeliveryGroups([]);
        return {};
      } catch {
        setEligibility({});
        setDeliveryGroups([]);
        return {};
      } finally {
        setLoadingEligibility(false);
      }
    },
    [requestPostPagos],
  );

  const fetchQuote = useCallback(
    async (
      dataProduct: ProductI[] | null | undefined,
      dataPurchase: Record<string, unknown> | undefined,
      options?: { partial?: boolean },
    ) => {
      if (!dataProduct?.length || !dataPurchase) {
        setQuote({
          productSubtotal: 0,
          shippingTotal: 0,
          insuranceTotal: 0,
          grandTotal: 0,
          groups: {},
        });
        return {
          productSubtotal: 0,
          shippingTotal: 0,
          insuranceTotal: 0,
          grandTotal: 0,
          groups: {},
        };
      }

      const safeProducts = normalizeProductsFromApi(dataProduct);

      setLoadingQuote(true);
      setQuoteError("");

      try {
        const resp = await requestPostPagos(
          {
            dataProduct: safeProducts,
            dataPurchase,
            partial: options?.partial === true,
          },
          "/checkout/quote",
        );

        if (resp.status === 200 && resp.data?.data) {
          const data = resp.data.data;
          const next = {
            productSubtotal: Number(data.productSubtotal) || 0,
            shippingTotal: Number(data.shippingTotal) || 0,
            insuranceTotal: Number(data.insuranceTotal) || 0,
            grandTotal: Number(data.grandTotal) || 0,
            groups: data.groups || {},
          };
          setQuote(next);
          if (data.eligibility) {
            setEligibility(data.eligibility);
          }
          return next;
        }

        setQuoteError("No se pudo obtener la cotización.");
        return {
          productSubtotal: 0,
          shippingTotal: 0,
          insuranceTotal: 0,
          grandTotal: 0,
          groups: {},
        };
      } catch (error: any) {
        setQuoteError(
          error?.response?.data?.message ||
            "Error al calcular envío y totales.",
        );
        return {
          productSubtotal: 0,
          shippingTotal: 0,
          insuranceTotal: 0,
          grandTotal: 0,
          groups: {},
        };
      } finally {
        setLoadingQuote(false);
      }
    },
    [requestPostPagos],
  );

  const getGroupShippingCost = useCallback(
    (groupKey: string) =>
      Number(
        (quote.groups as Record<string, { shipping?: number }>)?.[groupKey]
          ?.shipping ?? 0,
      ),
    [quote.groups],
  );

  const getGroupInsuranceCost = useCallback(
    (groupKey: string) =>
      Number(
        (quote.groups as Record<string, { insurance?: number }>)?.[groupKey]
          ?.insurance ?? 0,
      ),
    [quote.groups],
  );

  return {
    quote,
    eligibility,
    deliveryGroups,
    loadingQuote,
    loadingEligibility,
    quoteError,
    fetchQuote,
    fetchEligibility,
    setQuote,
    getGroupShippingCost,
    getGroupInsuranceCost,
  };
}

export type CheckoutQuote = ReturnType<typeof useCheckoutQuote>["quote"];

export const EMPTY_QUOTE: CheckoutQuote = {
  productSubtotal: 0,
  shippingTotal: 0,
  insuranceTotal: 0,
  grandTotal: 0,
  groups: {},
};

export default useCheckoutQuote;
