"use client";

import { useEffect, useState } from "react";
import { useTheContext } from "../services/globalContext";
import {
  getCartFetchInFlight,
  hasCartFetchSettled,
} from "../utils/cartFetchCache";

/**
 * Evita flash de EmptyState en checkout mientras el carrito del servidor
 * aún no se ha hidratado (dataCart empieza en []).
 */
export default function useCheckoutContentReady() {
  const { hasToken, dataCart, buyNowProduct } = useTheContext();
  const [ready, setReady] = useState(() => {
    if (hasToken === null) return false;
    if (!hasToken) return true;
    if (buyNowProduct || (dataCart?.length ?? 0) > 0) return true;
    return hasCartFetchSettled();
  });

  useEffect(() => {
    if (hasToken === null) return;
    if (!hasToken) {
      setReady(true);
      return;
    }

    if (buyNowProduct || (dataCart?.length ?? 0) > 0 || hasCartFetchSettled()) {
      setReady(true);
      return;
    }

    let cancelled = false;
    const flight = getCartFetchInFlight();
    if (flight) {
      void flight.finally(() => {
        if (!cancelled) setReady(true);
      });
    }

    const timer = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 2000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hasToken, dataCart?.length, buyNowProduct]);

  return ready;
}
