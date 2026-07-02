import type { CheckoutDraft } from "../hooks/useCheckoutDraft";
import { isSessionExpiredHandled } from "./sessionExpiredState";

/** Evita golpear getDraft en cada render/hook del checkout. */
const DRAFT_CACHE_TTL_MS = 45_000;

let cachedDraft: CheckoutDraft | null | undefined;
let cachedAt = 0;
let inFlight: Promise<CheckoutDraft | null> | null = null;

export function invalidateCheckoutDraftCache() {
  cachedDraft = undefined;
  cachedAt = 0;
}

export function setCheckoutDraftCache(draft: CheckoutDraft | null) {
  cachedDraft = draft;
  cachedAt = Date.now();
}

export async function getCheckoutDraftCached(
  fetcher: () => Promise<CheckoutDraft | null>,
  options?: { force?: boolean },
): Promise<CheckoutDraft | null> {
  if (isSessionExpiredHandled()) {
    return null;
  }

  const force = options?.force ?? false;
  const now = Date.now();

  if (
    !force &&
    cachedDraft !== undefined &&
    now - cachedAt < DRAFT_CACHE_TTL_MS
  ) {
    return cachedDraft;
  }

  if (!force && inFlight) {
    return inFlight;
  }

  inFlight = (async () => {
    try {
      const draft = await fetcher();
      setCheckoutDraftCache(draft);
      return draft;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}
