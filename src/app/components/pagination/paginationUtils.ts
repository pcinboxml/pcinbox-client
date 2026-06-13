/** Offset por defecto para listas/tablas (cuenta interna del contenedor). */
export const DEFAULT_SCROLL_OFFSET = 12;

/** Usar altura real del navbar fijo/sticky según viewport. */
export type ScrollOffsetOption = number | "auto";

const SCROLL_CONTAINER_ID = "scroll-container";

function isElementVisible(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = el.getBoundingClientRect();
  return rect.height > 0 && rect.width > 0;
}

/** Mide navbar visible (móvil fixed o desktop sticky) en el momento del scroll. */
export function measureVisibleHeaderOffset(extraPadding = 10): number {
  const mobileNav = document.querySelector<HTMLElement>(".mobile-navbar");
  if (mobileNav && isElementVisible(mobileNav)) {
    const position = window.getComputedStyle(mobileNav).position;
    if (position === "fixed" || position === "sticky") {
      return Math.ceil(mobileNav.getBoundingClientRect().height) + extraPadding;
    }
  }

  const desktopHeader = document.querySelector<HTMLElement>(".main-header");
  if (desktopHeader && isElementVisible(desktopHeader)) {
    return Math.ceil(desktopHeader.getBoundingClientRect().height) + extraPadding;
  }

  return DEFAULT_SCROLL_OFFSET;
}

function getScrollContainer(): HTMLElement | null {
  return document.getElementById(SCROLL_CONTAINER_ID);
}

export function getAppScrollContainer(): HTMLElement | null {
  return getScrollContainer();
}

function resolveOffset(offset: ScrollOffsetOption): number {
  return offset === "auto" ? measureVisibleHeaderOffset() : offset;
}

function scrollElementToAnchor(
  container: HTMLElement,
  target: HTMLElement,
  effectiveOffset: number,
): void {
  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const scrollTop =
    container.scrollTop +
    (targetRect.top - containerRect.top) -
    effectiveOffset;

  container.scrollTo({ top: Math.max(0, scrollTop), behavior: "auto" });
}

export function scrollToPaginationAnchor(
  anchorId: string,
  offset: ScrollOffsetOption = DEFAULT_SCROLL_OFFSET,
): void {
  const performScroll = () => {
    const target = document.getElementById(anchorId);
    const container = getScrollContainer();
    const effectiveOffset = resolveOffset(offset);

    if (!target) {
      container?.scrollTo({ top: 0, behavior: "auto" });
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    if (container) {
      scrollElementToAnchor(container, target, effectiveOffset);
      return;
    }

    const top =
      target.getBoundingClientRect().top + window.scrollY - effectiveOffset;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  };

  // Doble rAF + micro-retry: cubre reflow en móvil tras cambiar cards
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      performScroll();
      window.setTimeout(performScroll, 60);
    });
  });
}
