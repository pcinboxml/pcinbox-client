"use client";

import { useEffect, useRef } from "react";
import { scrollToPaginationAnchor } from "./paginationUtils";

/**
 * Scroll abrupto al ancla cuando cambia la página y el contenido ya está listo.
 * No hace scroll en la carga inicial (restaura posición vía useListViewRestore).
 */
export function usePaginationScroll(
  anchorId: string,
  page: number,
  ready: boolean,
) {
  const prevPageRef = useRef<number | null>(null);

  useEffect(() => {
    if (!ready) return;

    if (prevPageRef.current !== null && prevPageRef.current !== page) {
      requestAnimationFrame(() => scrollToPaginationAnchor(anchorId));
    }

    prevPageRef.current = page;
  }, [anchorId, page, ready]);
}
