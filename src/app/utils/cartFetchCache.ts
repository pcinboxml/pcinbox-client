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
  pageCache.clear();
  pageInFlight.clear();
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

  if (
    force &&
    cachedItems !== undefined &&
    now - cachedAt < CART_FORCE_MIN_INTERVAL_MS &&
    now - lastMutationFetchAt > CART_MUTATION_FORCE_MIN_INTERVAL_MS
  ) {
    return cachedItems;
  }

  if (inFlight) {
    return inFlight;
  }

  inFlight = (async () => {
    try {
      const items = await fetcher();
      setCartFetchCache(items);
      return items;
    } finally {
      inFlight = null;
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

/** Deduplica requests simultáneos a la misma página. */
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

  const pending = pageInFlight.get(key);
  if (pending) return pending;

  const run = (async () => {
    try {
      const entry = await fetcher();
      if (entry) {
        setCachedCartPage(page, limit, entry);
      }
      return entry;
    } finally {
      pageInFlight.delete(key);
    }
  })();

  pageInFlight.set(key, run);
  return run;
}
