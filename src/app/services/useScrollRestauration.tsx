"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { getActiveLockScrollTop } from "../components/modal/modalScrollLock";

function getMaxScroll(container: HTMLElement) {
  return Math.max(0, container.scrollHeight - container.clientHeight);
}

function storageKey(routeKey: string) {
  return `scroll-${routeKey}`;
}

function readSavedScroll(routeKey: string): number {
  const raw = sessionStorage.getItem(storageKey(routeKey));
  if (raw == null) return 0;
  const value = parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function writeSavedScroll(routeKey: string, value: number) {
  if (!Number.isFinite(value) || value < 0) return;
  sessionStorage.setItem(storageKey(routeKey), String(Math.round(value)));
}

function clearSavedScroll(routeKey: string) {
  sessionStorage.removeItem(storageKey(routeKey));
}

/**
 * Cada page (pathname + query) guarda su scroll en sessionStorage.
 * Al recargar o al volver a esa page, se restaura esa posición.
 * Si no hay valor o ya no es alcanzable → arriba (nunca forzar el fondo).
 */
export function useScrollRestoration(
  scrollRef: React.RefObject<HTMLElement | null>,
) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = useMemo(() => {
    const search = searchParams?.toString() ?? "";
    return search ? `${pathname}?${search}` : pathname;
  }, [pathname, searchParams]);

  const prevRouteKeyRef = useRef(routeKey);
  const isReadyToSaveRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
  }, []);

  // Al cambiar de page: guardar la saliente.
  if (routeKey !== prevRouteKeyRef.current) {
    const oldKey = prevRouteKeyRef.current;
    const oldPathname = oldKey.split("?")[0] || oldKey;
    if (scrollRef.current && !oldPathname.startsWith("/detailsProduct/")) {
      const locked = getActiveLockScrollTop();
      writeSavedScroll(oldKey, locked ?? scrollRef.current.scrollTop);
    }
    prevRouteKeyRef.current = routeKey;
    isReadyToSaveRef.current = false;
  }

  // Persistir al recargar / cerrar pestaña.
  useEffect(() => {
    const persist = () => {
      if (pathname.startsWith("/detailsProduct/")) return;
      const container = scrollRef.current;
      if (!container) return;
      const locked = getActiveLockScrollTop();
      writeSavedScroll(routeKey, locked ?? container.scrollTop);
    };

    window.addEventListener("pagehide", persist);
    window.addEventListener("beforeunload", persist);
    return () => {
      window.removeEventListener("pagehide", persist);
      window.removeEventListener("beforeunload", persist);
    };
  }, [pathname, routeKey, scrollRef]);

  // Guardar mientras el usuario hace scroll.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (!isReadyToSaveRef.current) return;
      if (getActiveLockScrollTop() != null) return;
      if (pathname.startsWith("/detailsProduct/")) return;
      writeSavedScroll(routeKey, container.scrollTop);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }, [pathname, routeKey, scrollRef]);

  // Restaurar (o ir arriba) al entrar a la page.
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) {
      isReadyToSaveRef.current = true;
      return;
    }

    const isDetails = pathname.startsWith("/detailsProduct/");
    if (isDetails) {
      container.scrollTop = 0;
      isReadyToSaveRef.current = true;
      return;
    }

    const targetScroll = readSavedScroll(routeKey);

    // Primera visita a esta page en la sesión → arriba.
    if (targetScroll <= 0) {
      container.scrollTop = 0;
      isReadyToSaveRef.current = true;
      return;
    }

    // Evitar heredar el scroll de la page anterior un frame.
    container.scrollTop = 0;

    let rafId = 0;
    let retries = 0;
    const maxRetries = 180; // ~3s: listas con fetch
    let lastMaxScroll = -1;
    let stableFrames = 0;

    const finish = (value: number, clearIfTop = false) => {
      const el = scrollRef.current;
      if (!el) {
        isReadyToSaveRef.current = true;
        return;
      }
      el.scrollTop = value;
      if (clearIfTop || value <= 0) {
        clearSavedScroll(routeKey);
      } else {
        writeSavedScroll(routeKey, value);
      }
      isReadyToSaveRef.current = true;
    };

    const restore = () => {
      const el = scrollRef.current;
      if (!el) {
        isReadyToSaveRef.current = true;
        return;
      }

      const maxScroll = getMaxScroll(el);

      if (maxScroll === lastMaxScroll) {
        stableFrames += 1;
      } else {
        stableFrames = 0;
        lastMaxScroll = maxScroll;
      }

      const canReachTarget = maxScroll >= targetScroll;
      // Esperar un poco a que cargue contenido async antes de rendirse.
      const contentLooksStable = stableFrames >= 10 && retries >= 24;
      const timedOut = retries >= maxRetries;

      if (canReachTarget) {
        finish(targetScroll);
        return;
      }

      if (contentLooksStable || timedOut) {
        // Casi alcanza (±150px) → acercar; si no, arriba (no fondo engañoso).
        const nearEnough = maxScroll > 0 && targetScroll - maxScroll <= 150;
        if (nearEnough) {
          finish(maxScroll);
        } else {
          finish(0, true);
        }
        return;
      }

      retries += 1;
      rafId = requestAnimationFrame(restore);
    };

    rafId = requestAnimationFrame(restore);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [pathname, routeKey, scrollRef]);
}
