"use client";

/**
 * Antes restauraba scroll Y por un segundo canal (listViewSession),
 * peleando con useScrollRestoration global.
 * El scroll entre pages lo maneja únicamente el wrapper global.
 */
export function useListViewRestore(_sessionKey: string, _ready: boolean) {
  // no-op on purpose
}
