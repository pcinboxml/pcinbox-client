"use client";

import { useEffect, useRef, useState } from "react";
import { getScrollContainer } from "../utils/scrollUtils";

const STICKY_BASE =
  "sticky bottom-0 bg-white p-4 z-50 mt-4 rounded-t-xl transition-shadow";
const STICKY_FLOATING =
  "shadow-[0_-4px_10px_rgba(0,0,0,0.05)] border-t border-gray-200";

/**
 * Barra de acciones sticky al fondo del #scroll-container.
 * Se despega sola al llegar a su posición natural; el sentinel solo controla la sombra.
 */
export function useStickyCheckoutActions() {
  const [isAtNaturalPosition, setIsAtNaturalPosition] = useState(false);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = bottomSentinelRef.current;
    if (!sentinel) return;

    const root = getScrollContainer();
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsAtNaturalPosition(Boolean(entry?.isIntersecting));
      },
      { root: root ?? null, threshold: 0 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  const stickyActionsClassName = `${STICKY_BASE} ${
    isAtNaturalPosition ? "" : STICKY_FLOATING
  }`.trim();

  return {
    bottomSentinelRef,
    stickyActionsClassName,
    isAtNaturalPosition,
  };
}
