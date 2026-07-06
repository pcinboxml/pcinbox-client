"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import useStorage from "../services/useStorage";
import {
  resolveCheckoutMode,
  resolveCheckoutProducts,
} from "../utils/checkoutStorage";
import useCheckoutDraft from "./useCheckoutDraft";
import useDeliveryReconfiguration from "./useDeliveryReconfiguration";
import useCartSync from "./useCartSync";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { getAuthToken } from "../utils/authStorage";
import { isSessionExpiredHandled } from "../utils/authSessionGuard";

const CHECKOUT_REQUOTE_PREFIXES = [
  "/confirma-productos",
  "/opciones-entrega",
  "/forma-de-pago",
  "/resumen",
];

const SUMMARY_REQUOTE_PREFIXES = ["/forma-de-pago", "/resumen"];

function isCheckoutRequotePath(pathname: string | null): boolean {
  if (!pathname) return false;
  return CHECKOUT_REQUOTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isSummaryRequotePath(pathname: string | null): boolean {
  if (!pathname) return false;
  return SUMMARY_REQUOTE_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );
}

/**
 * Re-cotiza envío, seguro y subtotal cuando el cron actualiza precio/stock
 * mientras el usuario está en checkout.
 */
export default function useCheckoutLiveSync() {
  const pathname = usePathname();
  const { dataCart, buyNowProduct } = useTheContext();
  const { checkoutMode } = useStorage();
  const { fetchSummary } = useCheckoutDraft();
  const { refresh: refreshDeliveryState } = useDeliveryReconfiguration();
  const { refreshCartFromServer } = useCartSync();

  useEffect(() => {
    return subscribeCatalogLiveSync((event) => {
      if (!isCheckoutRequotePath(pathname)) return;
      if (isSessionExpiredHandled() || !getAuthToken()) return;

      const mode = resolveCheckoutMode(
        checkoutMode,
        event.buyNowSnapshot ?? buyNowProduct,
        event.cartSnapshot ?? dataCart,
      );
      const products = resolveCheckoutProducts(
        mode,
        event.buyNowSnapshot ?? buyNowProduct,
        event.cartSnapshot ?? dataCart,
      );
      if (!products.length) return;

      void (async () => {
        await refreshCartFromServer({ force: true });

        if (pathname?.startsWith("/opciones-entrega")) {
          await refreshDeliveryState();
          return;
        }

        if (isSummaryRequotePath(pathname)) {
          await refreshDeliveryState();
          await fetchSummary(products);
        }
      })();
    });
  }, [
    pathname,
    checkoutMode,
    buyNowProduct,
    dataCart,
    fetchSummary,
    refreshDeliveryState,
    refreshCartFromServer,
  ]);
}
