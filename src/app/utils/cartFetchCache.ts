import ProductI from "../interfaces/products/product.interface";

export type CartPageSummary = {
  quantityTotal: number;
  subtotal: number;
};

export type CartPagination = {
  page: number;
  limit: number;
  totalRows: number;
  totalPages: number;
};

/** Payload de una página (sin metadata de cache). */
export type CartPagePayload = {
  items: ProductI[];
  pagination: CartPagination;
  summary: CartPageSummary;
};

/** Solo para lecturas pasivas; mutaciones usan force: true. */
const CART_CACHE_TTL_MS = 60_000;
/** Evita ráfagas de getCart en lecturas pasivas (navegación, abrir modal). */
const CART_FORCE_MIN_INTERVAL_MS = 5_000;
/** Tras mutación explícita siempre se puede refrescar de inmediato. */
const CART_MUTATION_FORCE_MIN_INTERVAL_MS = 400;
/** TTL corto para páginas del listado (modal/órdenes). */
const CART_PAGE_CACHE_TTL_MS = 20_000;

let cachedItems: ProductI[] | undefined;
let cachedAt = 0;
let inFlight: Promise<ProductI[]> | null = null;
/** Sube en cada invalidate; evita que un getCart viejo reescriba el cache. */
let fetchGeneration = 0;
let lastMutationFetchAt = 0;

type CartPageCacheEntry = CartPagePayload & { at: number };

const pageCache = new Map<string, CartPageCacheEntry>();
const pageInFlight = new Map<string, Promise<CartPagePayload | null>>();

function pageCacheKey(page: number, limit: number) {
  return `${page}:${limit}`;
}

export function invalidateCartFetchCache() {
  cachedItems = undefined;
  cachedAt = 0;
  inFlight = null;
  fetchGeneration += 1;
  pageCache.clear();
  pageInFlight.clear();
}

/** true si ya hubo al menos un getCart resuelto (incluye carrito vacío). */
export function hasCartFetchSettled(): boolean {
  return cachedItems !== undefined;
}

export function getCartFetchInFlight(): Promise<ProductI[]> | null {
  return inFlight;
}

export function markCartMutationFetch() {
  lastMutationFetchAt = Date.now();
}

export function setCartFetchCache(items: ProductI[]) {
  cachedItems = items;
  cachedAt = Date.now();
  // El modal/listados paginados no deben quedar con páginas viejas tras mutar el carrito.
  pageCache.clear();
  pageInFlight.clear();
}

export async function getCartCached(
  fetcher: () => Promise<ProductI[]>,
  options?: { force?: boolean },
): Promise<ProductI[]> {
  const force = options?.force ?? false;
  const now = Date.now();

  if (
    !force &&
    cachedItems !== undefined &&
    now - cachedAt < CART_CACHE_TTL_MS
  ) {
    return cachedItems;
  }

  // Tras mutación reciente, nunca devolver cache “fresco” por el throttle de 5s.
  const recentlyMutated =
    lastMutationFetchAt > 0 &&
    now - lastMutationFetchAt <= CART_MUTATION_FORCE_MIN_INTERVAL_MS;

  if (
    force &&
    !recentlyMutated &&
    cachedItems !== undefined &&
    now - cachedAt < CART_FORCE_MIN_INTERVAL_MS &&
    now - lastMutationFetchAt > CART_MUTATION_FORCE_MIN_INTERVAL_MS
  ) {
    return cachedItems;
  }

  // Reusar inFlight solo si es de la misma generación (no un getCart pre-mutación).
  if (inFlight) {
    return inFlight;
  }

  const generationAtStart = fetchGeneration;

  inFlight = (async () => {
    try {
      const items = await fetcher();
      // Si hubo invalidate mientras volaba la petición, no pisar el estado nuevo.
      if (generationAtStart !== fetchGeneration) {
        return cachedItems !== undefined ? cachedItems : items;
      }
      setCartFetchCache(items);
      return items;
    } finally {
      // No limpiar un inFlight de una generación más nueva.
      if (generationAtStart === fetchGeneration) {
        inFlight = null;
      }
    }
  })();

  return inFlight;
}

export function getCachedCartPage(
  page: number,
  limit: number,
): CartPagePayload | null {
  const key = pageCacheKey(page, limit);
  const hit = pageCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CART_PAGE_CACHE_TTL_MS) {
    pageCache.delete(key);
    return null;
  }
  const { at: _at, ...payload } = hit;
  return payload;
}

export function setCachedCartPage(
  page: number,
  limit: number,
  entry: CartPagePayload,
) {
  pageCache.set(pageCacheKey(page, limit), { ...entry, at: Date.now() });
}

export async function getCartPageCached(
  page: number,
  limit: number,
  fetcher: () => Promise<CartPagePayload | null>,
  options?: { force?: boolean },
): Promise<CartPagePayload | null> {
  const force = options?.force ?? false;
  const key = pageCacheKey(page, limit);

  if (!force) {
    const hit = getCachedCartPage(page, limit);
    if (hit) return hit;
  }

  const existing = pageInFlight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const payload = await fetcher();
      if (payload) setCachedCartPage(page, limit, payload);
      return payload;
    } finally {
      pageInFlight.delete(key);
    }
  })();

  pageInFlight.set(key, promise);
  return promise;
}
