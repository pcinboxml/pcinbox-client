"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getScrollContainer } from "../utils/scrollUtils";

const STICKY_BASE =
  "checkout-sticky-actions sticky bottom-0 z-30 mt-4 p-4 rounded-t-xl transition-[box-shadow,border-color,background-color] duration-200";
const STICKY_FLOATING =
  "bg-white dark:bg-zinc-900 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] dark:shadow-[0_-4px_10px_rgba(0,0,0,0.35)] border-t border-gray-200 dark:border-zinc-700";
/* Desktop (≥1024) anula el fondo vía CSS module; móvil/tablet lo mantienen blanco. */
const STICKY_NATURAL =
  "bg-white dark:bg-zinc-900 shadow-none border-t border-transparent";

/** Margen para entrar/salir de “flotando” y evitar thrashing en el umbral. */
const ENTER_FLOATING_PX = 28;
const EXIT_FLOATING_PX = 12;

/**
 * Barra de acciones sticky al fondo del #scroll-container.
 * Sombra/borde solo mientras flota; al llegar a su posición natural → sin sombra.
 * Usa hysteresis para que no parpadee al cruzar el umbral.
 */
export function useStickyCheckoutActions() {
  const [isFloating, setIsFloating] = useState(false);
  const [sentinelEl, setSentinelEl] = useState<HTMLDivElement | null>(null);
  const isFloatingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const bottomSentinelRef = useCallback((node: HTMLDivElement | null) => {
    setSentinelEl(node);
  }, []);

  useEffect(() => {
    if (!sentinelEl) return;

    const root = getScrollContainer();

    const computeFloating = (): boolean => {
      const sentinelRect = sentinelEl.getBoundingClientRect();

      if (!root) {
        const gap = window.innerHeight - sentinelRect.top;
        if (isFloatingRef.current) {
          return gap <= EXIT_FLOATING_PX;
        }
        return gap < -ENTER_FLOATING_PX;
      }

      const rootRect = root.getBoundingClientRect();
      // Distancia del sentinel al borde inferior del scroller (>0 = aún dentro).
      const inset = rootRect.bottom - sentinelRect.top;

      if (isFloatingRef.current) {
        // Solo deja de flotar cuando el sentinel ya entró claramente.
        return inset <= EXIT_FLOATING_PX;
      }
      // Solo empieza a flotar cuando el sentinel quedó claramente fuera.
      return inset < -ENTER_FLOATING_PX;
    };

    const update = () => {
      const next = computeFloating();
      if (next === isFloatingRef.current) return;
      isFloatingRef.current = next;
      setIsFloating(next);
    };

    const scheduleUpdate = () => {
      if (rafRef.current != null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        update();
      });
    };

    update();

    const observer = new IntersectionObserver(() => scheduleUpdate(), {
      root: root ?? null,
      // Umbrales mayores + rootMargin alineado a la hysteresis.
      rootMargin: `0px 0px -${EXIT_FLOATING_PX}px 0px`,
      threshold: [0, 0.25, 0.5, 1],
    });
    observer.observe(sentinelEl);

    root?.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      observer.disconnect();
      root?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafRef.current != null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [sentinelEl]);

  const stickyActionsClassName = `${STICKY_BASE} ${
    isFloating ? STICKY_FLOATING : STICKY_NATURAL
  }`.trim();

  return {
    bottomSentinelRef,
    stickyActionsClassName,
    isAtNaturalPosition: !isFloating,
  };
}
