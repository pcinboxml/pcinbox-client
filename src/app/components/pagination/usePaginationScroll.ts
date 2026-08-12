"use client";

/**
 * Antes forzaba scroll al ancla al paginar.
 * Ahora el dueño es useScrollRestoration (sin saltos locales).
 * Se mantienen los exports por compatibilidad; no-op.
 */
export function usePaginationScroll(
  _anchorId: string,
  _page: number,
  _ready: boolean,
  _scrollOffset?: unknown,
) {
  // no-op
}

export function useProductSectionPaginationScroll(
  _anchorId: string,
  _page: number,
  _ready: boolean,
) {
  // no-op
}
