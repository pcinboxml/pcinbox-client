"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  readQuerySession,
  saveQuerySession,
} from "@/app/utils/querySession";

type Options = {
  /** Si false, no restaura ni guarda (p. ej. rutas con contexto obligatorio). */
  enabled?: boolean;
};

/**
 * Guarda la query actual en sessionStorage y, si entras al path sin query
 * (menú de la app), restaura la última de esta pestaña.
 */
export function useListQuerySession(options?: Options) {
  const enabled = options?.enabled !== false;
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const restoredRef = useRef(false);

  useLayoutEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const currentSearch = window.location.search || "";
    const hasQuery = Boolean(currentSearch && currentSearch !== "?");

    if (hasQuery) {
      saveQuerySession(pathname, currentSearch);
      restoredRef.current = true;
      return;
    }

    if (restoredRef.current) {
      saveQuerySession(pathname, "");
      return;
    }

    const saved = readQuerySession(pathname);
    if (saved) {
      restoredRef.current = true;
      // replaceState sincroniza location.search antes de que otros effects lean URL.
      window.history.replaceState(
        window.history.state,
        "",
        `${pathname}${saved}`,
      );
      router.replace(`${pathname}${saved}`, { scroll: false });
      return;
    }

    restoredRef.current = true;
  }, [enabled, pathname, router, searchParams]);
}
