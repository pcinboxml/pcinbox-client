"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import useCartSync from "./useCartSync";
import { invalidateCartFetchCache } from "../utils/cartFetchCache";

/**
 * Mantiene dataCart alineado al navegar (botones de la app o flechas del navegador).
 * Una lectura suave por ruta; refresh forzado solo al restaurar desde bfcache.
 */
export default function useCartNavigationSync() {
  const pathname = usePathname();
  const { hasToken } = useTheContext();
  const { refreshCartFromServer } = useCartSync();
  const syncedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasToken) {
      syncedPathRef.current = null;
      return;
    }

    if (syncedPathRef.current === pathname) return;
    syncedPathRef.current = pathname;

    void refreshCartFromServer({ force: false });
  }, [hasToken, pathname, refreshCartFromServer]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted || !hasToken) return;

      syncedPathRef.current = null;
      invalidateCartFetchCache();
      void refreshCartFromServer({ force: true });
    };

    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [hasToken, refreshCartFromServer]);
}
