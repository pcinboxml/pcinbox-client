"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { getActiveLockScrollTop } from "../components/modal/modalScrollLock";

export function useScrollRestoration(
  scrollRef: React.RefObject<HTMLElement | null>,
) {
  const pathname = usePathname();
  const prevPathnameRef = useRef(pathname);
  const isReadyToSaveRef = useRef(false);

  // Configurar manual scroll restoration globalmente una sola vez
  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
  }, []);

  // 1. Guardado síncrono en tiempo de render al cambiar de ruta
  // Se ejecuta justo cuando cambia el pathname, antes de que el DOM
  // se actualice/reduzca y el navegador reinicie el scroll a 0.
  if (pathname !== prevPathnameRef.current) {
    const oldPath = prevPathnameRef.current;
    if (scrollRef.current && !oldPath.startsWith("/detailsProduct/")) {
      const scrollPos = scrollRef.current.scrollTop;
      sessionStorage.setItem(`scroll-${oldPath}`, scrollPos.toString());
    }
    prevPathnameRef.current = pathname;
    // Bloquear el guardado del scroll hasta que se complete la restauración de la nueva ruta
    isReadyToSaveRef.current = false;
  }

  // 2. Escuchar eventos de scroll en tiempo real
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      // Ignorar eventos de scroll si:
      // - La página aún no está lista/restaurada.
      // - Hay un modal activo bloqueando el scroll.
      // - Es una página excluida (como detalles de producto).
      if (!isReadyToSaveRef.current) return;
      if (getActiveLockScrollTop() != null) return;
      if (pathname.startsWith("/detailsProduct/")) return;

      sessionStorage.setItem(
        `scroll-${pathname}`,
        container.scrollTop.toString(),
      );
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }, [pathname, scrollRef]);

  // 3. Restaurar scroll al cambiar de pathname
  useEffect(() => {
    const isDetails = pathname.startsWith("/detailsProduct/");

    if (isDetails) {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
      }
      isReadyToSaveRef.current = true;
      return;
    }

    const saved = sessionStorage.getItem(`scroll-${pathname}`);
    if (!saved || !scrollRef.current) {
      isReadyToSaveRef.current = true;
      return;
    }

    const targetScroll = parseInt(saved, 10);
    let rafId: number;
    let retries = 0;
    const maxRetries = 150; // ~2.5 segundos a 60fps

    const restore = () => {
      const container = scrollRef.current;
      if (!container) {
        isReadyToSaveRef.current = true;
        return;
      }

      // Si el contenedor tiene la altura suficiente para el scroll guardado
      if (container.scrollHeight >= targetScroll) {
        container.scrollTop = targetScroll;
        isReadyToSaveRef.current = true;
      } else if (retries < maxRetries) {
        retries++;
        rafId = requestAnimationFrame(restore);
      } else {
        // Habilitar el guardado si alcanzamos el límite de reintentos
        isReadyToSaveRef.current = true;
      }
    };

    restore();

    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [pathname, scrollRef]);
}