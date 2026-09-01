"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import useStorage from "../services/useStorage";
import useCheckoutDraft from "./useCheckoutDraft";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { setCheckoutStep } from "../utils/checkoutStorage";

const CHECKOUT_PATH_PREFIXES = [
  "/confirma-productos",
  "/opciones-entrega",
  "/forma-de-pago",
  "/resumen",
  "/ordenes",
];

function isCheckoutPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return CHECKOUT_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Hidrata modo buy_now y producto desde el borrador del servidor (usuarios autenticados).
 * La sync del carrito vive en useCartNavigationSync (wrapper).
 */
export default function useCheckoutBootstrap() {
  const pathname = usePathname();
  const { hasToken, buyNowProduct, setBuyNowProduct } = useTheContext();
  const { setCheckoutMode } = useStorage();
  const { getDraft, fetchSummary } = useCheckoutDraft();
  const hydratedForPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasToken) {
      hydratedForPathRef.current = null;
    }
  }, [hasToken]);

  useEffect(() => {
    if (!isCheckoutPath(pathname)) {
      hydratedForPathRef.current = null;
      return;
    }
    if (!hasToken || buyNowProduct) return;
    if (hydratedForPathRef.current === pathname) return;

    let cancelled = false;

    void (async () => {
      try {
        const draft = await getDraft();
        if (cancelled) return;

        if (draft?.checkoutMode) {
          setCheckoutMode(draft.checkoutMode);
        }

        if (typeof draft?.checkoutStep === "number") {
          setCheckoutStep(draft.checkoutStep as CheckoutStep);
        }

        if (draft?.checkoutMode === "buy_now" && draft.buyNow) {
          const summary = await fetchSummary();
          const product = summary?.products?.[0];
          if (!cancelled && product) {
            setBuyNowProduct(product);
          }
        }
      } catch {
        // sin borrador o error de red
      } finally {
        if (!cancelled) {
          hydratedForPathRef.current = pathname;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    hasToken,
    pathname,
    buyNowProduct,
    setBuyNowProduct,
    setCheckoutMode,
    getDraft,
    fetchSummary,
  ]);
}
