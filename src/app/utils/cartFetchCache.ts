import ProductI from "../interfaces/products/product.interface";

/** Solo para lecturas pasivas; mutaciones usan force: true. */
const CART_CACHE_TTL_MS = 60_000;

let cachedItems: ProductI[] | undefined;
let cachedAt = 0;
let inFlight: Promise<ProductI[]> | null = null;

export function invalidateCartFetchCache() {
  cachedItems = undefined;
  cachedAt = 0;
}

export function setCartFetchCache(items: ProductI[]) {
  cachedItems = items;
  cachedAt = Date.now();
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

  if (!force && inFlight) {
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
