"use client";

import { RefObject, useEffect } from "react";

const DESKTOP_MIN_WIDTH = 1200;
const BOTTOM_GAP_PX = 16;
const MIN_HEIGHT_PX = 180;

function resolveScrollRoot(sidebar: HTMLElement): HTMLElement | Window {
  const appScroll = document.getElementById("scroll-container");
  if (appScroll instanceof HTMLElement) return appScroll;
  return window;
}

/**
 * Limita la altura del sidebar sticky al espacio visible bajo su top actual,
 * para que el scroll interno muestre todo el contenido sin depender del scroll de página.
 */
export function useStickySidebarMaxHeight(
  sidebarRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return;

    const update = () => {
      if (window.innerWidth < DESKTOP_MIN_WIDTH) {
        sidebar.style.removeProperty("max-height");
        return;
      }

      const rect = sidebar.getBoundingClientRect();
      const available = Math.floor(
        window.innerHeight - rect.top - BOTTOM_GAP_PX,
      );
      sidebar.style.maxHeight = `${Math.max(MIN_HEIGHT_PX, available)}px`;
    };

    const scrollRoot = resolveScrollRoot(sidebar);
    update();

    const onScrollOrResize = () => update();
    scrollRoot.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => update())
        : null;
    ro?.observe(sidebar);
    if (scrollRoot instanceof HTMLElement) ro?.observe(scrollRoot);

    return () => {
      scrollRoot.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      ro?.disconnect();
      sidebar.style.removeProperty("max-height");
    };
  }, [sidebarRef]);
}
