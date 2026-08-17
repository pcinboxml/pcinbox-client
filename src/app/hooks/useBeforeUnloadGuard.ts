"use client";

import { useEffect } from "react";

/**
 * Permite el próximo unload sin diálogo (redirects intencionales a pasarela, etc.).
 * Se consume en el primer `beforeunload`.
 */
let bypassOnce = false;

export function bypassBeforeUnloadOnce() {
  bypassOnce = true;
}

/**
 * Diálogo nativo al recargar/cerrar pestaña mientras `enabled` sea true.
 * Chrome/Edge/Firefox ignoran el mensaje custom.
 */
export function useBeforeUnloadGuard(
  enabled: boolean,
  message = "Hay una operación en curso. Si sales ahora, puede no completarse.",
) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (bypassOnce) {
        bypassOnce = false;
        return;
      }
      event.preventDefault();
      event.returnValue = message;
      return message;
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [enabled, message]);
}

export default useBeforeUnloadGuard;
