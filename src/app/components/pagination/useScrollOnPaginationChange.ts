"use client";

import { useEffect, useRef } from "react";
import {
  LIST_RESULTS_HEADER_ID,
  scrollAppToListPaginationTop,
} from "@/app/utils/scrollUtils";

type UseScrollOnPaginationChangeOptions = {
  /** Default: LIST_RESULTS_HEADER_ID */
  anchorId?: string;
  /** Default true */
  enabled?: boolean;
  /**
   * Durante hydrate/restore de URL: solo sincroniza la página previa,
   * sin hacer scroll (mismo patrón que result-search-category).
   */
  suppress?: boolean;
};

/**
 * Al cambiar `page`, scroll suave al ancla del listado
 * (mismo comportamiento que result-search-category).
 */
export function useScrollOnPaginationChange(
  page: number,
  options?: UseScrollOnPaginationChangeOptions,
): void {
  const anchorId = options?.anchorId ?? LIST_RESULTS_HEADER_ID;
  const enabled = options?.enabled !== false;
  const suppress = options?.suppress === true;
  const prevPageRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      prevPageRef.current = page;
      return;
    }

    if (suppress) {
      prevPageRef.current = page;
      return;
    }

    if (prevPageRef.current == null) {
      prevPageRef.current = page;
      return;
    }

    if (prevPageRef.current !== page) {
      scrollAppToListPaginationTop(anchorId, { force: true });
    }
    prevPageRef.current = page;
  }, [page, enabled, suppress, anchorId]);
}
