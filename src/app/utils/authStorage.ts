/**
 * Auth: cookie httpOnly (persistencia) + JWT/perfil en memoria.
 * localStorage: no identidad (idUser/email/phone/…). Preferencias (theme) aparte.
 */
import {
  clearAccountScopedCheckoutStorage,
  clearGuestBuyNowAndCheckoutProgress,
} from "./checkoutStorage";
import { resetSessionExpiredGuard } from "./sessionExpiredState";
import { clearAllQuerySessions } from "./querySession";
import { publicEnv } from "@/app/config/env";
import { isTokenExpired } from "./authToken";

/** Keys legacy a borrar si quedaron de versiones anteriores. */
export const AUTH_STORAGE_KEYS = {
  token: "token",
  idUser: "idUser",
  email: "email",
  name: "name",
  lastname: "lastname",
  authGoogle: "authGoogle",
  phone: "phone",
} as const;

const GOOGLE_PENDING_KEY = "auth_google_pending";
/** Hint no-PII para checkoutStorage (evitar carrito guest si hay sesión). */
const AUTH_ACTIVE_KEY = "pcinbox_auth_active";

export type AuthSession = {
  token?: string;
  idUser: string | number;
  email?: string;
  name?: string;
  lastname?: string;
  authGoogle?: boolean;
  phone?: string;
};

type MemoryProfile = {
  idUser: string | null;
  email?: string;
  name?: string;
  lastname?: string;
  authGoogle: boolean;
  phone?: string;
};

type SessionProfile = {
  idUser: string | number;
  email: string;
  name: string;
  lastname: string;
  authGoogle: boolean;
};

let memoryAccessToken: string | null = null;
let memoryProfile: MemoryProfile = {
  idUser: null,
  authGoogle: false,
};

function isBrowser() {
  return typeof window !== "undefined";
}

/**
 * QA/PROD en *.pcinbox.com.mx: cookie Domain compartida basta (sin JWT en JS).
 * Local / hosts distintos (Heroku, etc.): hace falta Bearer en memoria.
 */
export function usesSharedAuthCookie(): boolean {
  try {
    const apiHost = new URL(publicEnv.apiUrl).hostname;
    const pagosHost = new URL(publicEnv.apiUrlPagos || publicEnv.apiUrl)
      .hostname;
    const proveedorHost = new URL(
      publicEnv.apiUrlProveedor || publicEnv.apiUrl,
    ).hostname;
    const shared = (h: string) =>
      h === "pcinbox.com.mx" || h.endsWith(".pcinbox.com.mx");
    return shared(apiHost) && shared(pagosHost) && shared(proveedorHost);
  } catch {
    return false;
  }
}

/** Cabecera anti-CSRF para mutaciones con cookie. El JWT nunca viaja desde JavaScript (sin Bearer). */
export function authBearerHeaders(): Record<string, string> {
  return { "X-PCINBOX-Client": "1" };
}

function purgeLegacyAuthLocalStorage() {
  if (!isBrowser()) return;
  Object.values(AUTH_STORAGE_KEYS).forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });
}

export function setMemoryAccessToken(token: string | null) {
  memoryAccessToken =
    token && token !== "null" && token !== "undefined" ? token : null;
}

export function getAuthToken(): string | null {
  if (!memoryAccessToken) return null;
  if (isTokenExpired(memoryAccessToken)) {
    memoryAccessToken = null;
    return null;
  }
  return memoryAccessToken;
}

export function getAuthUserId(): string | null {
  return memoryProfile.idUser;
}

export function getAuthProfile(): Pick<
  AuthSession,
  "email" | "name" | "lastname"
> {
  return {
    email: memoryProfile.email,
    name: memoryProfile.name,
    lastname: memoryProfile.lastname,
  };
}

export function getAuthPhone(): string {
  return String(memoryProfile.phone || "").trim();
}

export function setAuthPhone(value: string | null | undefined) {
  const phone = String(value || "").trim();
  memoryProfile = { ...memoryProfile, phone: phone || undefined };
  if (isBrowser()) {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEYS.phone);
    } catch {
      // ignore
    }
  }
}

export function isAuthGoogle(): boolean {
  return memoryProfile.authGoogle === true;
}

export function markGoogleAuthPending() {
  if (!isBrowser()) return;
  try {
    sessionStorage.setItem(GOOGLE_PENDING_KEY, "1");
  } catch {
    // ignore
  }
}

export function isGoogleAuthPending(): boolean {
  if (!isBrowser()) return false;
  try {
    return sessionStorage.getItem(GOOGLE_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearGoogleAuthPending() {
  if (!isBrowser()) return;
  try {
    sessionStorage.removeItem(GOOGLE_PENDING_KEY);
  } catch {
    // ignore
  }
}

export function hasAuthToken(): boolean {
  return Boolean(getAuthToken() || getAuthUserId());
}

export function hasValidAuthSession(): boolean {
  return Boolean(getAuthToken() || getAuthUserId());
}

export function setAuthSession(session: AuthSession) {
  if (!isBrowser()) return;

  const previousUserId = getAuthUserId();
  const switchingAccount =
    previousUserId && String(previousUserId) !== String(session.idUser);

  if (switchingAccount) {
    clearAccountScopedCheckoutStorage();
  } else {
    clearGuestBuyNowAndCheckoutProgress();
  }

  purgeLegacyAuthLocalStorage();

  // JWT solo en cookies httpOnly (BFF / Domain). Nunca en memoria JS.
  setMemoryAccessToken(null);
  if (session.token) {
    void persistBffSession(session.token);
  }

  memoryProfile = {
    idUser: String(session.idUser),
    email: session.email,
    name: session.name,
    lastname: session.lastname,
    authGoogle: Boolean(session.authGoogle),
    phone: session.phone ?? memoryProfile.phone,
  };

  if (session.authGoogle) {
    clearGoogleAuthPending();
  }

  try {
    sessionStorage.setItem(AUTH_ACTIVE_KEY, "1");
  } catch {
    // ignore
  }

  resetSessionExpiredGuard();
}

export function isAuthActiveHint(): boolean {
  if (!isBrowser()) return false;
  if (memoryProfile.idUser) return true;
  try {
    return sessionStorage.getItem(AUTH_ACTIVE_KEY) === "1";
  } catch {
    return false;
  }
}

/** One-shot: JWT → cookie httpOnly BFF (+ API si aplica). No queda en JS. */
export async function persistBffSession(token: string): Promise<boolean> {
  if (!isBrowser() || !token) return false;
  try {
    const resp = await fetch("/api/auth/bff-session", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

/** @deprecated Usar persistBffSession */
export async function establishAuthCookieFromToken(
  token: string,
): Promise<boolean> {
  return persistBffSession(token);
}

/** Ya no se usa JWT en memoria; BFF cookie basta. */
export async function refreshMemoryAccessToken(): Promise<string | null> {
  setMemoryAccessToken(null);
  return null;
}

/** Sesión vía BFF (cookie httpOnly), sin JWT en memoria. */
export async function fetchSessionProfile(): Promise<SessionProfile | null> {
  if (!isBrowser()) return null;
  try {
    const resp = await fetch(`${publicEnv.browserApiUrl}/user/session`, {
      method: "GET",
      credentials: "include",
      headers: { "X-PCINBOX-Client": "1" },
    });
    if (!resp.ok) {
      // Diagnóstico: si falla, el navbar vuelve a «Ingresar» sin ningún aviso.
      console.warn("[session] /user/session falló", resp.status);
      return null;
    }
    const json = await resp.json();
    const data = json?.data;
    if (!data?.idUser) {
      console.warn("[session] /user/session sin idUser", json);
      return null;
    }
    return {
      idUser: data.idUser,
      email: data.email || "",
      name: data.name || "",
      lastname: data.lastname || "",
      authGoogle: Boolean(data.authGoogle),
    };
  } catch (error) {
    console.warn("[session] error de red en /user/session", error);
    return null;
  }
}

export function clearAuthSession() {
  if (!isBrowser()) return;

  setMemoryAccessToken(null);
  memoryProfile = { idUser: null, authGoogle: false };
  clearGoogleAuthPending();
  try {
    sessionStorage.removeItem(AUTH_ACTIVE_KEY);
    sessionStorage.removeItem("pcinbox_last_activity");
  } catch {
    // ignore
  }

  void fetch("/api/auth/bff-session", {
    method: "DELETE",
    credentials: "include",
  }).catch(() => undefined);

  void fetch(`${publicEnv.browserApiUrl}/user/logout`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-PCINBOX-Client": "1",
    },
    body: "{}",
  }).catch(() => undefined);

  purgeLegacyAuthLocalStorage();
  clearAccountScopedCheckoutStorage();
  clearAllQuerySessions();
}

/** Al boot: limpia identidad vieja en LS una vez. */
export function scrubLegacyAuthLocalStorageOnce() {
  purgeLegacyAuthLocalStorage();
}
