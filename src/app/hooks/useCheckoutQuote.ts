"use client";

import { useCallback, useState } from "react";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import ProductI from "../interfaces/products/product.interface";

export type GroupQuote = {
  subtotal: number;
  shipping: number;
  insurance: number;
  configured: boolean;
};

export type CheckoutQuote = {
  productSubtotal: number;
  shippingTotal: number;
  insuranceTotal: number;
  grandTotal: number;
  groups: Record<string, GroupQuote>;
};

const EMPTY_QUOTE: CheckoutQuote = {
  productSubtotal: 0,
  shippingTotal: 0,
  insuranceTotal: 0,
  grandTotal: 0,
  groups: {},
};

/**
 * Obtiene totales calculados en el servidor (misma lógica que al crear el pago).
 */
export function useCheckoutQuote() {
  const { requestPostPagos } = usePasarelaDePagos();
  const [quote, setQuote] = useState<CheckoutQuote>(EMPTY_QUOTE);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const fetchQuote = useCallback(
    async (
      dataProduct: ProductI[] | null | undefined,
      dataPurchase: Record<string, unknown> | undefined,
      options?: { partial?: boolean },
    ) => {
      if (!dataProduct?.length || !dataPurchase) {
        setQuote(EMPTY_QUOTE);
        return EMPTY_QUOTE;
      }

      setLoadingQuote(true);
      setQuoteError("");

      try {
        const resp = await requestPostPagos(
          {
            dataProduct,
            dataPurchase,
            partial: options?.partial === true,
          },
          "/checkout/quote",
        );

        if (resp.status === 200 && resp.data?.data) {
          const data = resp.data.data;
          const next: CheckoutQuote = {
            productSubtotal: Number(data.productSubtotal) || 0,
            shippingTotal: Number(data.shippingTotal) || 0,
            insuranceTotal: Number(data.insuranceTotal) || 0,
            grandTotal: Number(data.grandTotal) || 0,
            groups: data.groups || {},
          };
          setQuote(next);
          return next;
        }

        setQuote(EMPTY_QUOTE);
        setQuoteError("No se pudo obtener la cotización.");
        return EMPTY_QUOTE;
      } catch (error: any) {
        setQuote(EMPTY_QUOTE);
        setQuoteError(
          error?.response?.data?.message ||
            "Error al calcular envío y totales.",
        );
        return EMPTY_QUOTE;
      } finally {
        setLoadingQuote(false);
      }
    },
    [requestPostPagos],
  );

  const getGroupShippingCost = useCallback(
    (groupKey: string) => quote.groups[groupKey]?.shipping ?? 0,
    [quote.groups],
  );

  const getGroupInsuranceCost = useCallback(
    (groupKey: string) => quote.groups[groupKey]?.insurance ?? 0,
    [quote.groups],
  );

  return {
    quote,
    loadingQuote,
    quoteError,
    fetchQuote,
    setQuote,
    getGroupShippingCost,
    getGroupInsuranceCost,
  };
}

export default useCheckoutQuote;
