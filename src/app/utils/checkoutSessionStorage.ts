/**
 * Estado efímero de checkout en sessionStorage (solo la pestaña actual).
 * No persiste montos ni totales — solo selecciones de UI para rehidratar la vista.
 */
export const CHECKOUT_SESSION_KEYS = {
  ui: "checkout_ui_session",
  /** Aviso 2–3 días hábiles a sucursal (SFD/GDL/CDMX + Recoger). */
  remotePickupNotice: "checkout_remote_pickup_notice",
} as const;

export type CheckoutUiSession = {
  optionEnvio?: Record<string, string>;
  seguroEnvioRequired?: Record<string, "si" | "no" | "">;
  addressByStore?: Record<string, number>;
};

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function readCheckoutUiSession(): CheckoutUiSession {
  if (typeof window === "undefined") return {};
  return safeParse<CheckoutUiSession>(
    sessionStorage.getItem(CHECKOUT_SESSION_KEYS.ui),
  ) ?? {};
}

export function writeCheckoutUiSession(partial: CheckoutUiSession) {
  if (typeof window === "undefined") return;
  const prev = readCheckoutUiSession();
  sessionStorage.setItem(
    CHECKOUT_SESSION_KEYS.ui,
    JSON.stringify({ ...prev, ...partial }),
  );
}

const DELIVERY_METHOD_STASH_KEY = "checkout_delivery_method_stash";

export type StashedDeliveryGroup = {
  shipping_method: string;
  idAddress?: number | null;
  wantsInsurance?: "si" | "no" | null;
};

/** Métodos ya elegidos, aunque el producto ya no esté en esa bodega. */
export function readDeliveryMethodStash(): Record<string, StashedDeliveryGroup> {
  if (typeof window === "undefined") return {};
  return (
    safeParse<Record<string, StashedDeliveryGroup>>(
      sessionStorage.getItem(DELIVERY_METHOD_STASH_KEY),
    ) ?? {}
  );
}

function writeDeliveryMethodStash(stash: Record<string, StashedDeliveryGroup>) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(DELIVERY_METHOD_STASH_KEY, JSON.stringify(stash));
}

export function rememberDeliveryMethods(
  groups?: Record<
    string,
    {
      shipping_method?: string;
      idAddress?: number | null;
      wantsInsurance?: "si" | "no" | null;
    }
  >,
  uiSession?: CheckoutUiSession,
) {
  const stash = readDeliveryMethodStash();
  let changed = false;

  const keep = (
    key: string,
    method: string | undefined,
    idAddress?: number | null,
    wantsInsurance?: "si" | "no" | null,
  ) => {
    if (!method) return;
    const current = stash[key];
    if (
      current?.shipping_method === method &&
      (current.idAddress ?? null) === (idAddress ?? current.idAddress ?? null) &&
      (current.wantsInsurance ?? null) ===
        (wantsInsurance ?? current.wantsInsurance ?? null)
    ) {
      return;
    }
    stash[key] = {
      shipping_method: method,
      idAddress: idAddress ?? current?.idAddress ?? null,
      wantsInsurance: wantsInsurance ?? current?.wantsInsurance ?? null,
    };
    changed = true;
  };

  for (const [key, group] of Object.entries(groups ?? {})) {
    keep(key, group?.shipping_method, group?.idAddress, group?.wantsInsurance);
  }

  for (const [key, method] of Object.entries(uiSession?.optionEnvio ?? {})) {
    const insurance = uiSession?.seguroEnvioRequired?.[key];
    keep(
      key,
      method,
      uiSession?.addressByStore?.[key],
      insurance === "si" || insurance === "no" ? insurance : undefined,
    );
  }

  if (changed) writeDeliveryMethodStash(stash);
}

export function forgetDeliveryMethods(keys: string[]) {
  if (!keys.length) return;
  const stash = readDeliveryMethodStash();
  let changed = false;
  for (const key of keys) {
    if (!(key in stash)) continue;
    delete stash[key];
    changed = true;
  }
  if (changed) writeDeliveryMethodStash(stash);
}

/** Marca si el checkout actual tiene pickup en sucursal desde bodega remota. */
export function setRemotePickupNoticePending(show: boolean) {
  if (typeof window === "undefined") return;
  if (show) {
    sessionStorage.setItem(CHECKOUT_SESSION_KEYS.remotePickupNotice, "1");
  } else {
    sessionStorage.removeItem(CHECKOUT_SESSION_KEYS.remotePickupNotice);
  }
}

export function peekRemotePickupNoticePending(): boolean {
  if (typeof window === "undefined") return false;
  return (
    sessionStorage.getItem(CHECKOUT_SESSION_KEYS.remotePickupNotice) === "1"
  );
}

export function clearCheckoutUiSession() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(CHECKOUT_SESSION_KEYS.ui);
  sessionStorage.removeItem(DELIVERY_METHOD_STASH_KEY);
  sessionStorage.removeItem(CHECKOUT_SESSION_KEYS.remotePickupNotice);
}
