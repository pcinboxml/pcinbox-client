"use client";

import { useCallback, useEffect, useState } from "react";
import { getScrollContainer } from "../utils/scrollUtils";

const STICKY_BASE =
  "sticky bottom-0 bg-white p-4 z-50 mt-4 rounded-t-xl transition-[box-shadow,border-color] duration-200";
const STICKY_FLOATING =
  "shadow-[0_-4px_10px_rgba(0,0,0,0.05)] border-t border-gray-200";
const STICKY_NATURAL = "shadow-none border-t border-transparent";

/**
 * Barra de acciones sticky al fondo del #scroll-container.
 * Sombra/borde solo mientras flota; al llegar a su posición natural → sin sombra.
 */
export function useStickyCheckoutActions() {
  const [isFloating, setIsFloating] = useState(false);
  const [sentinelEl, setSentinelEl] = useState<HTMLDivElement | null>(null);

  const bottomSentinelRef = useCallback((node: HTMLDivElement | null) => {
    setSentinelEl(node);
  }, []);

  useEffect(() => {
    if (!sentinelEl) return;

    const root = getScrollContainer();

    const update = () => {
      const sentinelRect = sentinelEl.getBoundingClientRect();

      if (!root) {
        setIsFloating(sentinelRect.top >= window.innerHeight - 1);
        return;
      }

      const rootRect = root.getBoundingClientRect();
      const atNatural = sentinelRect.top < rootRect.bottom - 1;
      setIsFloating(!atNatural);
    };

    update();

    const observer = new IntersectionObserver(() => update(), {
      root: root ?? null,
      threshold: [0, 0.01, 1],
    });
    observer.observe(sentinelEl);

    root?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      root?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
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
