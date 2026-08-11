"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { getActiveLockScrollTop } from "../components/modal/modalScrollLock";
import {
  beginScrollRestoration,
  buildScrollRouteKey,
  endScrollRestoration,
  getScrollContainer,
  reassertScrollRestoration,
  setAppScrollTop,
} from "../utils/scrollUtils";

function getMaxScroll(container: HTMLElement) {
  return Math.max(0, container.scrollHeight - container.clientHeight);
}

function storageKey(routeKey: string) {
  return `scroll-${routeKey}`;
}

function readSavedScroll(routeKey: string): number {
  try {
    const raw = sessionStorage.getItem(storageKey(routeKey));
    if (raw == null) return 0;
    const value = parseInt(raw, 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeSavedScroll(routeKey: string, value: number) {
  if (!Number.isFinite(value) || value < 0) return;
  try {
    sessionStorage.setItem(storageKey(routeKey), String(Math.round(value)));
  } catch {
    // private mode / quota
  }
}

function clearSavedScroll(routeKey: string) {
  try {
    sessionStorage.removeItem(storageKey(routeKey));
  } catch {
    // ignore
  }
}

function shouldSkipPath(pathname: string) {
  return pathname.startsWith("/detailsProduct/");
}

/**
 * Dueño único del scroll entre pages (#scroll-container):
 * - Guarda por routeKey (pathname + identidad, sin page/filtros).
 * - Al entrar: corta herencia (0) y restaura lo guardado si existe.
 * - Ventana de restore: bloquea resets locales y reafirma la posición.
 */
export function useScrollRestoration(
  scrollRef: React.RefObject<HTMLElement | null>,
) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = useMemo(
    () => buildScrollRouteKey(pathname, searchParams),
    [pathname, searchParams],
  );

  const prevRouteKeyRef = useRef(routeKey);
  const isReadyToSaveRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
  }, []);

  // Guardar page saliente al cambiar de routeKey.
  if (routeKey !== prevRouteKeyRef.current) {
    const oldKey = prevRouteKeyRef.current;
    const oldPathname = oldKey.split("?")[0] || oldKey;
    if (scrollRef.current && !shouldSkipPath(oldPathname)) {
      const locked = getActiveLockScrollTop();
      writeSavedScroll(oldKey, locked ?? scrollRef.current.scrollTop);
    }
    prevRouteKeyRef.current = routeKey;
    isReadyToSaveRef.current = false;
    endScrollRestoration();
  }

  useEffect(() => {
    const persist = () => {
      if (shouldSkipPath(pathname)) return;
      const container = scrollRef.current ?? getScrollContainer();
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

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (!isReadyToSaveRef.current) return;
      if (getActiveLockScrollTop() != null) return;
      if (shouldSkipPath(pathname)) return;
      writeSavedScroll(routeKey, container.scrollTop);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }, [pathname, routeKey, scrollRef]);

  useLayoutEffect(() => {
    const container = scrollRef.current ?? getScrollContainer();
    if (!container) {
      isReadyToSaveRef.current = true;
      return;
    }

    // Cortar siempre la herencia del contenedor compartido.
    container.scrollTop = 0;

    if (shouldSkipPath(pathname)) {
      beginScrollRestoration(routeKey, 0);
      const holdStart = performance.now();
      let rafId = 0;
      const holdTop = () => {
        reassertScrollRestoration();
        if (performance.now() - holdStart < 250) {
          rafId = requestAnimationFrame(holdTop);
          return;
        }
        endScrollRestoration();
        isReadyToSaveRef.current = true;
      };
      rafId = requestAnimationFrame(holdTop);
      return () => {
        cancelAnimationFrame(rafId);
        endScrollRestoration();
      };
    }

    const targetScroll = readSavedScroll(routeKey);
    beginScrollRestoration(routeKey, targetScroll);

    let rafId = 0;
    let retries = 0;
    const maxRetries = 180;
    let lastMaxScroll = -1;
    let stableFrames = 0;
    let holdUntil = 0;
    let finishedValue: number | null = null;

    const finish = (value: number, clearIfTop = false) => {
      const el = scrollRef.current ?? getScrollContainer();
      if (!el) {
        endScrollRestoration();
        isReadyToSaveRef.current = true;
        return;
      }

      const next = Math.max(0, value);
      beginScrollRestoration(routeKey, next);
      el.scrollTop = next;
      setAppScrollTop(next, "auto");

      if (clearIfTop || next <= 0) {
        clearSavedScroll(routeKey);
      } else {
        writeSavedScroll(routeKey, next);
      }

      finishedValue = next;
      holdUntil = performance.now() + (next > 0 ? 900 : 400);
    };

    const tick = () => {
      const el = scrollRef.current ?? getScrollContainer();
      if (!el) {
        endScrollRestoration();
        isReadyToSaveRef.current = true;
        return;
      }

      // Ya aplicamos: mantener la posición frente a resets locales tardíos.
      if (finishedValue != null) {
        reassertScrollRestoration();
        if (performance.now() < holdUntil) {
          rafId = requestAnimationFrame(tick);
          return;
        }
        endScrollRestoration();
        isReadyToSaveRef.current = true;
        return;
      }

      // Sin historial para esta page → quedarse arriba un momento y soltar.
      if (targetScroll <= 0) {
        finish(0, true);
        rafId = requestAnimationFrame(tick);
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
      const contentLooksStable = stableFrames >= 10 && retries >= 24;
      const timedOut = retries >= maxRetries;

      if (canReachTarget) {
        finish(targetScroll);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (contentLooksStable || timedOut) {
        const nearEnough = maxScroll > 0 && targetScroll - maxScroll <= 150;
        if (nearEnough) {
          finish(maxScroll);
        } else {
          // Mejor arriba que un fondo engañoso por contenido más corto.
          finish(0, true);
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      retries += 1;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      endScrollRestoration();
    };
  }, [pathname, routeKey, scrollRef]);
}
