"use client";

import { useCallback, useState } from "react";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import ProductI from "../interfaces/products/product.interface";
import { normalizeProductsFromApi } from "../utils/jsonSafe";
import { extractApiErrorMessage } from "../utils/apiError";
import { CheckoutQuote, EMPTY_QUOTE } from "./useCheckoutQuote";

export type { CheckoutQuote };

export type CheckoutValidateResult =
  | { valid: true; quote: CheckoutQuote }
  | { valid: false; quote: CheckoutQuote; error: string };

export type CheckoutValidateOptions = {
  /** Validar stock live (TechSmart/Dicotech/PCInBOX). Solo en /resumen antes de pagar. */
  checkStock?: boolean;
};

export function useCheckoutValidate() {
  const { requestPostPagos } = usePasarelaDePagos();
  const [validating, setValidating] = useState(false);
  const [validateError, setValidateError] = useState("");

  const validateCheckout = useCallback(
    async (
      dataProduct: ProductI[] | null | undefined,
      dataPurchase: Record<string, unknown> | undefined,
      options?: CheckoutValidateOptions,
    ): Promise<CheckoutValidateResult> => {
      if (!dataProduct?.length || !dataPurchase) {
        const error = "Faltan productos u opciones de entrega.";
        setValidateError(error);
        return { valid: false, quote: EMPTY_QUOTE, error };
      }

      const checkStock = options?.checkStock === true;

      setValidating(true);
      setValidateError("");

      try {
        const resp = await requestPostPagos(
          {
            dataProduct: normalizeProductsFromApi(dataProduct),
            dataPurchase,
            checkStock,
          },
          "/checkout/validate",
          { silent: true },
        );

        if (resp.status === 200 && resp.data?.data?.quote) {
          return {
            valid: true,
            quote: resp.data.data.quote as CheckoutQuote,
          };
        }

        const error =
          resp.data?.message ||
          (checkStock
            ? "No se pudo validar stock y totales."
            : "No se pudo validar entrega y cotización.");
        setValidateError(error);
        return { valid: false, quote: EMPTY_QUOTE, error };
      } catch (error: unknown) {
        const message = extractApiErrorMessage(
          error,
          checkStock
            ? "Error al validar stock y totales."
            : "Error al validar entrega y cotización.",
        );
        setValidateError(message);
        return { valid: false, quote: EMPTY_QUOTE, error: message };
      } finally {
        setValidating(false);
      }
    },
    [requestPostPagos],
  );

  return { validateCheckout, validating, validateError };
}

export default useCheckoutValidate;
