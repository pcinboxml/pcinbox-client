const SCROLL_CONTAINER_ID = "scroll-container";

/** Params que identifican “qué page/listado” es (sí van en la clave de scroll). */
const IDENTITY_QUERY_PARAMS = new Set([
  "categoryId",
  "idProduct",
  "name",
  "single",
  "email",
  "page",
  "softwarePage",
]);

/** Params de paginado: al cambiar solo estos, no se fuerza top si no hay historial. */
const PAGINATION_QUERY_PARAMS = new Set(["page", "softwarePage"]);

type RestoreState = {
  routeKey: string;
  target: number;
  until: number;
};

let restoreState: RestoreState | null = null;

export function getScrollContainer(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return document.getElementById(SCROLL_CONTAINER_ID);
}

export function getAppScrollTop(): number {
  const container = getScrollContainer();
  return container?.scrollTop ?? window.scrollY ?? 0;
}

export function setAppScrollTop(
  top: number,
  behavior: ScrollBehavior = "auto",
): void {
  const value = Math.max(0, top);
  const container = getScrollContainer();
  if (container) {
    container.scrollTo({ top: value, behavior });
    return;
  }
  window.scrollTo({ top: value, behavior });
}

/** Clave estable por page: pathname + query de identidad (incluye `page`, sin filtros/orden). */
export function buildScrollRouteKey(
  pathname: string,
  searchParams: { get: (key: string) => string | null; keys: () => IterableIterator<string> },
): string {
  const parts: string[] = [];
  const keys = Array.from(searchParams.keys())
    .filter((key) => IDENTITY_QUERY_PARAMS.has(key))
    .sort();

  for (const key of keys) {
    const value = searchParams.get(key);
    if (value != null && value !== "") {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
  }

  return parts.length > 0 ? `${pathname}?${parts.join("&")}` : pathname;
}

/** Misma listado/identidad ignorando params de paginado. */
export function getScrollRouteKeyWithoutPage(routeKey: string): string {
  const qIndex = routeKey.indexOf("?");
  if (qIndex < 0) return routeKey;

  const pathname = routeKey.slice(0, qIndex);
  const query = routeKey.slice(qIndex + 1);
  const parts = query
    .split("&")
    .filter(Boolean)
    .filter((part) => {
      const key = decodeURIComponent(part.split("=")[0] || "");
      return !PAGINATION_QUERY_PARAMS.has(key);
    });

  return parts.length > 0 ? `${pathname}?${parts.join("&")}` : pathname;
}

/** true si solo cambió la página de paginado dentro del mismo listado. */
export function isPaginationOnlyRouteChange(
  fromKey: string,
  toKey: string,
): boolean {
  if (!fromKey || !toKey || fromKey === toKey) return false;
  return getScrollRouteKeyWithoutPage(fromKey) === getScrollRouteKeyWithoutPage(toKey);
}

export function beginScrollRestoration(routeKey: string, target: number): void {
  restoreState = {
    routeKey,
    target: Math.max(0, target),
    until: Date.now() + 3500,
  };
}

export function endScrollRestoration(): void {
  restoreState = null;
}

export function isScrollRestoring(routeKey?: string): boolean {
  if (!restoreState) return false;
  if (Date.now() > restoreState.until) {
    restoreState = null;
    return false;
  }
  if (routeKey && restoreState.routeKey !== routeKey) return false;
  return true;
}

export function getScrollRestoreTarget(): number | null {
  if (!isScrollRestoring()) return null;
  return restoreState?.target ?? null;
}

/** Reaplica la posición objetivo si algo la movió durante la ventana de restore. */
export function reassertScrollRestoration(): void {
  if (!isScrollRestoring()) return;
  const target = restoreState?.target ?? 0;
  const container = getScrollContainer();
  if (!container) return;
  if (Math.abs(container.scrollTop - target) > 2) {
    container.scrollTop = target;
  }
}

function scrollAllToTop(behavior: ScrollBehavior = "smooth") {
  setAppScrollTop(0, behavior);
  window.scrollTo({ top: 0, behavior });
  document.documentElement?.scrollTo({ top: 0, behavior });
  document.body?.scrollTo({ top: 0, behavior });
  const mainContent = document.querySelector("main");
  if (mainContent) {
    mainContent.scrollTo({ top: 0, behavior });
  }
}

/**
 * Sube el scroll de la app.
 * Durante restauración global se ignora (salvo force), para no pisar la posición.
 */
export const scrollToTopRobust = (
  delay = 150,
  options?: { force?: boolean },
) => {
  if (!options?.force && isScrollRestoring()) return;

  if (delay <= 0) {
    scrollAllToTop("auto");
    return;
  }

  setTimeout(() => {
    if (!options?.force && isScrollRestoring()) return;
    scrollAllToTop("smooth");
  }, delay);
};
