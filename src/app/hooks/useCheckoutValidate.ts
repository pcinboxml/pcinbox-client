"use client";

import { useCallback, useState } from "react";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import ProductI from "../interfaces/products/product.interface";
import { CheckoutQuote, EMPTY_QUOTE } from "./useCheckoutQuote";

export type { CheckoutQuote };

export function useCheckoutValidate() {
  const { requestPostPagos } = usePasarelaDePagos();
  const [validating, setValidating] = useState(false);
  const [validateError, setValidateError] = useState("");

  const validateCheckout = useCallback(
    async (
      dataProduct: ProductI[] | null | undefined,
      dataPurchase: Record<string, unknown> | undefined,
    ) => {
      if (!dataProduct?.length || !dataPurchase) {
        setValidateError("Faltan productos u opciones de entrega.");
        return { valid: false as const, quote: EMPTY_QUOTE };
      }

      setValidating(true);
      setValidateError("");

      try {
        const resp = await requestPostPagos(
          { dataProduct, dataPurchase },
          "/checkout/validate",
        );

        if (resp.status === 200 && resp.data?.data?.quote) {
          return {
            valid: true as const,
            quote: resp.data.data.quote as CheckoutQuote,
          };
        }

        setValidateError("No se pudo validar el checkout.");
        return { valid: false as const, quote: EMPTY_QUOTE };
      } catch (error: any) {
        const message =
          error?.response?.data?.message ||
          "Error al validar stock y totales.";
        setValidateError(message);
        return { valid: false as const, quote: EMPTY_QUOTE };
      } finally {
        setValidating(false);
      }
    },
    [requestPostPagos],
  );

  return { validateCheckout, validating, validateError };
}

export default useCheckoutValidate;
