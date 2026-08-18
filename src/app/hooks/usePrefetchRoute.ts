"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Precarga el JS de una o varias rutas mientras el usuario sigue en la actual. */
export function usePrefetchRoute(route: string | string[]) {
  const router = useRouter();
  const routes = Array.isArray(route) ? route : [route];
  const key = routes.join("|");

  useEffect(() => {
    routes.forEach((path) => {
      if (path) router.prefetch(path);
    });
    // key serializa la lista; router es estable en Next.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, key]);
}
