import type { CheckoutDraft } from "../hooks/useCheckoutDraft";
import { isSessionExpiredHandled } from "./sessionExpiredState";

type CheckoutDraftPatch = Omit<
  CheckoutDraft,
  "deliveryGroups" | "paymentMethod"
> & {
  deliveryGroups?: CheckoutDraft["deliveryGroups"] | null;
  paymentMethod?: CheckoutDraft["paymentMethod"] | null;
};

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

/** Aplica un patch al draft en memoria para que el siguiente paso no espere al POST. */
export function mergeCheckoutDraftCache(partial: CheckoutDraftPatch): CheckoutDraft {
  const current: CheckoutDraft =
    cachedDraft && typeof cachedDraft === "object" ? { ...cachedDraft } : {};

  if (partial.checkoutMode !== undefined) {
    current.checkoutMode = partial.checkoutMode;
  }
  if (partial.checkoutStep !== undefined) {
    current.checkoutStep = partial.checkoutStep;
  }
  if ("buyNow" in partial) {
    current.buyNow = partial.buyNow;
  }
  if (partial.deliveryGroups === null) {
    current.deliveryGroups = undefined;
  } else if (partial.deliveryGroups) {
    current.deliveryGroups = {
      ...(current.deliveryGroups ?? {}),
      ...partial.deliveryGroups,
    };
  }
  if (partial.paymentMethod === null) {
    current.paymentMethod = null;
  } else if (partial.paymentMethod !== undefined) {
    current.paymentMethod = partial.paymentMethod;
  }

  setCheckoutDraftCache(current);
  return current;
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
