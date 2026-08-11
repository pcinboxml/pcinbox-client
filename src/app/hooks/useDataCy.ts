"use client";

import { useEffect, useState } from "react";

/**
 * Atributos data-cy solo en cliente (post-mount).
 * Evita hydration mismatch cuando SSR/HMR no incluyen aún esos attrs.
 */
export function useCyReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

export function cyAttr(
  ready: boolean,
  value: string,
): { "data-cy"?: string } {
  return ready ? { "data-cy": value } : {};
}
