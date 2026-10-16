/**
 * Política de scroll de la app (#scroll-container):
 *
 * - restore / reassert → instant (`auto`)
 * - filter / sort en listados de categoría/marca → smooth al header del listado
 *   (`scrollAppToListPaginationTop`), no full top
 * - texto de "Buscar..." en ese listado → no mueve el scroll
 * - paginado (solo cambia `page` / `softwarePage`) → smooth al header del listado
 * - chrome (logo / “subir”) → instant top (`force` si hace falta)
 * - focus a contenido (bloque entrega, sección PC) → smooth
 *
 * Pages no deben escribir `scrollTop` / `window.scrollTo` directo:
 * usar `requestAppScrollTop` o `scrollAppToElement`.
 */

import { measureListResultsHeaderOffset } from "../components/pagination/paginationUtils";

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

export type AppScrollReason =
  | "filter"
  | "chrome"
  | "focus"
  | "restore"
  | "manual";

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
  searchParams: {
    get: (key: string) => string | null;
    keys: () => IterableIterator<string>;
  },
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
  return (
    getScrollRouteKeyWithoutPage(fromKey) === getScrollRouteKeyWithoutPage(toKey)
  );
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
  return restoreState?.target ?? 0;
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

function behaviorForReason(
  reason: AppScrollReason,
  explicit?: ScrollBehavior,
): ScrollBehavior {
  if (explicit) return explicit;
  if (reason === "focus") return "smooth";
  return "auto";
}

/**
 * API intencional de scroll de app.
 * Durante restore se ignora salvo `force` (chrome / focus crítico).
 */
export function requestAppScrollTop(
  top = 0,
  options?: {
    reason?: AppScrollReason;
    behavior?: ScrollBehavior;
    force?: boolean;
    delayMs?: number;
  },
): void {
  const reason = options?.reason ?? "manual";
  const force = options?.force === true || reason === "chrome";
  if (!force && isScrollRestoring()) return;

  const behavior = behaviorForReason(reason, options?.behavior);
  const delayMs = options?.delayMs ?? 0;

  const run = () => {
    if (!force && isScrollRestoring()) return;
    setAppScrollTop(top, behavior);
  };

  if (delayMs <= 0) {
    run();
    return;
  }
  window.setTimeout(run, delayMs);
}

/** Scroll suave/instant a un elemento dentro del contenedor app. */
export function scrollAppToElement(
  target: HTMLElement,
  options?: {
    behavior?: ScrollBehavior;
    block?: ScrollLogicalPosition;
    offsetPx?: number;
    force?: boolean;
  },
): void {
  if (!options?.force && isScrollRestoring()) return;

  const container = getScrollContainer();
  const behavior = options?.behavior ?? "smooth";
  const offset = options?.offsetPx ?? 0;

  if (!container) {
    target.scrollIntoView({
      behavior,
      block: options?.block ?? "center",
    });
    return;
  }

  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const nextTop =
    container.scrollTop + (targetRect.top - containerRect.top) - offset;
  container.scrollTo({ top: Math.max(0, nextTop), behavior });
}

/**
 * Sube el scroll de la app.
 * Durante restauración global se ignora (salvo force), para no pisar la posición.
 * @deprecated Prefer `requestAppScrollTop(0, { reason })`.
 */
export const scrollToTopRobust = (
  delay = 150,
  options?: { force?: boolean },
) => {
  requestAppScrollTop(0, {
    reason: options?.force ? "chrome" : "filter",
    force: options?.force,
    delayMs: delay,
    behavior: delay <= 0 ? "auto" : "smooth",
  });
};

/** Id del encabezado del listado (título categoría + toolbar). */
export const LIST_RESULTS_HEADER_ID = "list-results-header";

/** @deprecated usar LIST_RESULTS_HEADER_ID */
export const LIST_PAGINATION_TOP_ID = LIST_RESULTS_HEADER_ID;

/**
 * Scroll suave al encabezado del listado (título + buscar/ordenar/paginado top),
 * no al top absoluto de la page ni solo al paginador.
 */
export function scrollAppToListPaginationTop(
  anchorId: string = LIST_RESULTS_HEADER_ID,
  options?: { force?: boolean; offsetPx?: number },
): void {
  if (!options?.force && isScrollRestoring()) return;

  const run = () => {
    if (!options?.force && isScrollRestoring()) return;
    const target = document.getElementById(anchorId);
    if (!target) {
      requestAppScrollTop(0, {
        reason: "focus",
        behavior: "smooth",
        force: options?.force,
      });
      return;
    }

    const offset =
      options?.offsetPx ?? measureListResultsHeaderOffset(16);

    scrollAppToElement(target, {
      behavior: "smooth",
      offsetPx: offset,
      force: options?.force,
    });
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(run);
  });
}
