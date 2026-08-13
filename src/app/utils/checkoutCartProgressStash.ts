/**
 * Guarda el progreso del checkout de carrito mientras corre un "Comprar ahora",
 * para que add/buy-now no se pisen.
 */
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import {
  CheckoutMode,
  getCheckoutMode,
  getCheckoutStep,
  ProductCheckoutSnapshot,
  readCheckoutSnapshot,
  setCheckoutMode,
  setCheckoutStep,
  writeCheckoutSnapshot,
} from "./checkoutStorage";
import {
  CheckoutUiSession,
  clearCheckoutUiSession,
  readCheckoutUiSession,
  writeCheckoutUiSession,
} from "./checkoutSessionStorage";

const STASH_KEY = "checkout_cart_progress_stash";

export type CartCheckoutStash = {
  step: CheckoutStep | null;
  mode: CheckoutMode | null;
  snapshot: ProductCheckoutSnapshot[];
  uiSession: CheckoutUiSession;
};

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function hasActiveCartCheckoutProgress(): boolean {
  if (typeof window === "undefined") return false;
  if (getCheckoutMode() !== "cart") return false;

  const step = getCheckoutStep();
  if (step != null && step > CheckoutStep.CONFIRMAR_PRODUCTOS) {
    return true;
  }

  const ui = readCheckoutUiSession();
  return Object.keys(ui.optionEnvio || {}).length > 0;
}

export function stashCartCheckoutProgress(): boolean {
  if (typeof window === "undefined") return false;
  if (!hasActiveCartCheckoutProgress()) return false;

  const stash: CartCheckoutStash = {
    step: getCheckoutStep(),
    mode: getCheckoutMode(),
    snapshot: readCheckoutSnapshot(),
    uiSession: readCheckoutUiSession(),
  };

  try {
    sessionStorage.setItem(STASH_KEY, JSON.stringify(stash));
  } catch {
    return false;
  }
  return true;
}

export function readCartCheckoutStash(): CartCheckoutStash | null {
  if (typeof window === "undefined") return null;
  try {
    return safeParse<CartCheckoutStash>(sessionStorage.getItem(STASH_KEY));
  } catch {
    return null;
  }
}

export function clearCartCheckoutStash(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(STASH_KEY);
  } catch {
    // ignore
  }
}

/** Restaura step/mode/snapshot/UI del carrito y limpia el stash. */
export function restoreCartCheckoutStash(): CartCheckoutStash | null {
  const stash = readCartCheckoutStash();
  if (!stash) return null;

  clearCartCheckoutStash();

  if (stash.mode) setCheckoutMode(stash.mode);
  if (stash.step != null) setCheckoutStep(stash.step);
  writeCheckoutSnapshot(Array.isArray(stash.snapshot) ? stash.snapshot : []);

  clearCheckoutUiSession();
  if (stash.uiSession && Object.keys(stash.uiSession).length > 0) {
    writeCheckoutUiSession(stash.uiSession);
  }

  return stash;
}
