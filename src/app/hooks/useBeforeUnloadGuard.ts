"use client";

import { useEffect } from "react";

/**
 * Muestra el diálogo nativo del navegador al recargar/cerrar la pestaña
 * mientras `enabled` sea true (petición o proceso en curso).
 *
 * Nota: Chrome/Edge/Firefox ignoran el mensaje custom y muestran uno genérico.
 * No uses `alert()` aquí: no bloquea el unload de forma fiable.
 */
export function useBeforeUnloadGuard(
  enabled: boolean,
  message = "Hay una operación en curso. Si sales ahora, puede no completarse.",
) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;
      return message;
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [enabled, message]);
}

export default useBeforeUnloadGuard;
