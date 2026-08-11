"use client";

import { useEffect, useRef } from "react";
import {
  scrollToPaginationAnchor,
  DEFAULT_SCROLL_OFFSET,
  type ScrollOffsetOption,
} from "./paginationUtils";

/**
 * Scroll abrupto al ancla cuando cambia la página y el contenido ya está listo.
 * No hace scroll en la carga inicial (la posición la restaura useScrollRestoration).
 */
export function usePaginationScroll(
  anchorId: string,
  page: number,
  ready: boolean,
  scrollOffset: ScrollOffsetOption = DEFAULT_SCROLL_OFFSET,
) {
  const prevPageRef = useRef<number | null>(null);

  useEffect(() => {
    if (!ready) return;

    if (prevPageRef.current !== null && prevPageRef.current !== page) {
      import("@/app/utils/scrollUtils").then((mod) => {
        if (mod.isScrollRestoring()) return;
        scrollToPaginationAnchor(anchorId, scrollOffset);
      });
    }

    prevPageRef.current = page;
  }, [anchorId, page, ready, scrollOffset]);
}

/**
 * PC Gamer / Workstation: offset dinámico según navbar en cada viewport.
 */
export function useProductSectionPaginationScroll(
  anchorId: string,
  page: number,
  ready: boolean,
) {
  usePaginationScroll(anchorId, page, ready, "auto");
}
