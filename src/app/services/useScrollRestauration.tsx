"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { getActiveLockScrollTop } from "../components/modal/modalScrollLock";
import {
  beginScrollRestoration,
  buildScrollRouteKey,
  endScrollRestoration,
  getScrollContainer,
  isPaginationOnlyRouteChange,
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

/**
 * Dueño único del scroll entre pages (#scroll-container):
 * - Guarda por routeKey (pathname + identidad, incluye `page`).
 * - Al entrar: corta herencia (0) y restaura lo guardado si existe.
 * - En paginado (solo cambia page): la page hace scroll suave al paginado top.
 * - Ventana de restore: bloquea resets locales y reafirma la posición.
 * - En F5: espera a que el contenido crezca (skeleton/API) antes de rendirse;
 *   nunca borra la posición guardada solo porque el layout aún era corto.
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
  const previousRouteKeyForRestoreRef = useRef<string | null>(null);
  const isReadyToSaveRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
  }, []);

  // Guardar page saliente al cambiar de routeKey.
  if (routeKey !== prevRouteKeyRef.current) {
    const oldKey = prevRouteKeyRef.current;
    if (scrollRef.current) {
      const locked = getActiveLockScrollTop();
      writeSavedScroll(oldKey, locked ?? scrollRef.current.scrollTop);
    }
    previousRouteKeyForRestoreRef.current = oldKey;
    prevRouteKeyRef.current = routeKey;
    isReadyToSaveRef.current = false;
    endScrollRestoration();
  }

  useEffect(() => {
    const persist = () => {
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

    const fromRouteKey = previousRouteKeyForRestoreRef.current;
    previousRouteKeyForRestoreRef.current = null;
    const paginationOnly =
      fromRouteKey != null &&
      isPaginationOnlyRouteChange(fromRouteKey, routeKey);

    const savedScroll = readSavedScroll(routeKey);

    // Cambio solo de page: la page hace scroll suave al paginado superior.
    // No forzar scrollTop=0 aquí (pelearía con ese movimiento).
    if (paginationOnly) {
      clearSavedScroll(routeKey);
      endScrollRestoration();
      isReadyToSaveRef.current = true;
      return;
    }

    // Cortar herencia del contenedor compartido antes de restaurar.
    container.scrollTop = 0;

    const targetScroll = savedScroll;
    beginScrollRestoration(routeKey, targetScroll);

    let rafId = 0;
    let retries = 0;
    // ~8s a 60fps: APIs/skeletons/auth guards tardan más que un layout estático.
    const maxRetries = targetScroll > 0 ? 480 : 60;
    let lastMaxScroll = -1;
    let stableFrames = 0;
    let holdUntil = 0;
    let finishedValue: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let lateGrowTimer = 0;
    const startedAt = performance.now();

    const applyScroll = (value: number) => {
      const el = scrollRef.current ?? getScrollContainer();
      if (!el) return;
      const next = Math.max(0, value);
      beginScrollRestoration(routeKey, next);
      el.scrollTop = next;
      setAppScrollTop(next, "auto");
    };

    const finish = (value: number, clearIfTop = false) => {
      const el = scrollRef.current ?? getScrollContainer();
      if (!el) {
        endScrollRestoration();
        isReadyToSaveRef.current = true;
        return;
      }

      const next = Math.max(0, value);
      applyScroll(next);

      // Solo borrar historial si realmente debíamos quedar en top (sin target).
      // Si fallamos por contenido corto, NO borrar: otro ciclo / late grow puede recuperar.
      if (clearIfTop && next <= 0 && targetScroll <= 0) {
        clearSavedScroll(routeKey);
      } else if (next > 0) {
        writeSavedScroll(routeKey, next);
      }

      finishedValue = next;
      holdUntil = performance.now() + (next > 0 ? 900 : 400);
    };

    const watchLateContentGrowth = (desired: number) => {
      if (desired <= 0) return;
      const el = scrollRef.current ?? getScrollContainer();
      if (!el || typeof ResizeObserver === "undefined") return;

      const tryBump = () => {
        const node = scrollRef.current ?? getScrollContainer();
        if (!node) return;
        const maxScroll = getMaxScroll(node);
        if (maxScroll >= desired) {
          applyScroll(desired);
          writeSavedScroll(routeKey, desired);
          resizeObserver?.disconnect();
          resizeObserver = null;
          return;
        }
        if (maxScroll > node.scrollTop + 2) {
          const clamped = Math.min(desired, maxScroll);
          applyScroll(clamped);
          writeSavedScroll(routeKey, clamped);
        }
      };

      resizeObserver = new ResizeObserver(() => {
        tryBump();
      });
      resizeObserver.observe(el);
      // Hijos del main suelen crecer sin cambiar el tamaño del scroller box.
      const main = el.querySelector("main");
      if (main) resizeObserver.observe(main);

      lateGrowTimer = window.setTimeout(() => {
        resizeObserver?.disconnect();
        resizeObserver = null;
      }, 10000);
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
        // Si no alcanzamos el target, seguir mirando crecimiento de contenido (F5 + async).
        if (targetScroll > 0 && (finishedValue ?? 0) + 2 < targetScroll) {
          watchLateContentGrowth(targetScroll);
        }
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
      const timedOut =
        retries >= maxRetries || performance.now() - startedAt > 8000;
      // Solo considerar “estable y corto” si ya hubo algo de altura real y
      // llevamos rato sin crecer — nunca en el skeleton vacío inicial.
      const contentLooksFullyShort =
        maxScroll > 0 &&
        stableFrames >= 30 &&
        retries >= 90 &&
        maxScroll < targetScroll;

      if (canReachTarget) {
        finish(targetScroll);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (timedOut || contentLooksFullyShort) {
        // Clamp a lo disponible; NO ir a 0 ni borrar el saved del target original.
        finish(Math.min(targetScroll, maxScroll), false);
        rafId = requestAnimationFrame(tick);
        return;
      }

      retries += 1;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (lateGrowTimer) window.clearTimeout(lateGrowTimer);
      resizeObserver?.disconnect();
      endScrollRestoration();
    };
  }, [pathname, routeKey, scrollRef]);
}
