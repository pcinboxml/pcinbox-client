const FOCUS_KEYS_STORAGE = "checkout_delivery_focus_keys";
const PROMPT_SIG_STORAGE = "checkout_reconfig_prompt_sig";
const PROMPT_TS_STORAGE = "checkout_reconfig_prompt_ts";

/** Evita reabrir el mismo aviso en ráfaga (navegación + guards). */
const PROMPT_COOLDOWN_MS = 10_000;

function safeGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // private mode / quota
  }
}

function safeRemove(key: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function writeDeliveryReconfigFocusKeys(keys: string[]) {
  const unique = Array.from(
    new Set(keys.map(String).filter((key) => key.trim().length > 0)),
  );
  if (!unique.length) {
    safeRemove(FOCUS_KEYS_STORAGE);
    return;
  }
  safeSet(FOCUS_KEYS_STORAGE, JSON.stringify(unique));
}

function parseFocusKeys(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(String).filter(Boolean);
  } catch {
    return [];
  }
}

/** Lee sin borrar (sobrevive remount / Strict Mode). */
export function peekDeliveryReconfigFocusKeys(): string[] {
  return parseFocusKeys(safeGet(FOCUS_KEYS_STORAGE));
}

export function clearDeliveryReconfigFocusKeys() {
  safeRemove(FOCUS_KEYS_STORAGE);
}

/** Lee y limpia las keys a resaltar (una sola vez). */
export function consumeDeliveryReconfigFocusKeys(): string[] {
  const keys = peekDeliveryReconfigFocusKeys();
  clearDeliveryReconfigFocusKeys();
  return keys;
}

export function shouldPromptDeliveryReconfig(signature: string): boolean {
  if (!signature) return false;
  const lastSig = safeGet(PROMPT_SIG_STORAGE);
  const lastTs = Number(safeGet(PROMPT_TS_STORAGE) || 0);
  if (
    lastSig === signature &&
    Number.isFinite(lastTs) &&
    Date.now() - lastTs < PROMPT_COOLDOWN_MS
  ) {
    return false;
  }
  return true;
}

export function markDeliveryReconfigPrompted(signature: string) {
  if (!signature) return;
  safeSet(PROMPT_SIG_STORAGE, signature);
  safeSet(PROMPT_TS_STORAGE, String(Date.now()));
}

export function clearDeliveryReconfigPromptDedupe() {
  safeRemove(PROMPT_SIG_STORAGE);
  safeRemove(PROMPT_TS_STORAGE);
}

export function collectPendingDeliveryKeys(state: {
  unconfiguredKeys?: string[];
  invalidShippingKeys?: string[];
}): string[] {
  return Array.from(
    new Set([
      ...(state.unconfiguredKeys ?? []).map(String),
      ...(state.invalidShippingKeys ?? []).map(String),
    ]),
  );
}
