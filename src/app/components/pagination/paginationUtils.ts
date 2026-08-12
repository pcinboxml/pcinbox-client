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

/** Mide navbar visible (móvil fixed/sticky o desktop) en el momento del scroll. */
export function measureVisibleHeaderOffset(extraPadding = 10): number {
  let offset = DEFAULT_SCROLL_OFFSET;

  const mobileNav = document.querySelector<HTMLElement>(".mobile-navbar");
  if (mobileNav && isElementVisible(mobileNav)) {
    const position = window.getComputedStyle(mobileNav).position;
    if (position === "fixed" || position === "sticky") {
      offset = Math.ceil(mobileNav.getBoundingClientRect().height) + extraPadding;
    }
  } else {
    const desktopHeader = document.querySelector<HTMLElement>(".main-header");
    if (desktopHeader && isElementVisible(desktopHeader)) {
      offset =
        Math.ceil(desktopHeader.getBoundingClientRect().height) + extraPadding;
    }
  }

  return offset;
}

/**
 * Offset para anclar el encabezado de listados (categoría/marca/software).
 * En móvil/tablet suma la barra sticky Ordenar/Filtrar si está visible.
 */
export function measureListResultsHeaderOffset(extraPadding = 16): number {
  let offset = measureVisibleHeaderOffset(extraPadding);

  // Barra sticky de filtros en result-search-category (≤1199px).
  const mobileFilterBar = document.querySelector<HTMLElement>(
    "[data-list-sticky-filters]",
  );
  if (mobileFilterBar && isElementVisible(mobileFilterBar)) {
    const position = window.getComputedStyle(mobileFilterBar).position;
    if (position === "fixed" || position === "sticky") {
      offset += Math.ceil(mobileFilterBar.getBoundingClientRect().height);
    }
  }

  return offset;
}

export function getAppScrollContainer(): HTMLElement | null {
  return document.getElementById(SCROLL_CONTAINER_ID);
}

/**
 * @deprecated El dueño del scroll es useScrollRestoration.
 * Preferir `scrollAppToElement` de scrollUtils para focus intencional.
 * Se mantiene como no-op para no reintroducir saltos locales.
 */
export function scrollToPaginationAnchor(
  _anchorId: string,
  _offset: ScrollOffsetOption = DEFAULT_SCROLL_OFFSET,
): void {
  // no-op
}
