import { sanitizeAppRelativePath } from "./safeRedirect";

const DEFAULT_POST_LOGIN_PATH = "/principal";

const AUTH_ONLY_PATHS = new Set(["/register", "/forgotpassword"]);

function isAuthOnlyPath(pathname: string): boolean {
  if (AUTH_ONLY_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/register/")) return true;
  return pathname.startsWith("/auth/") || pathname.startsWith("/api/auth");
}

/** Ruta relativa (con query/hash) a la que volver tras iniciar sesión. */
export function getPostLoginRedirectPath(
  fallback = DEFAULT_POST_LOGIN_PATH,
): string {
  if (typeof window === "undefined") return fallback;

  const path = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const pathname = window.location.pathname;

  if (!pathname || isAuthOnlyPath(pathname)) {
    return fallback;
  }

  return sanitizeAppRelativePath(path || fallback, fallback);
}

/** URL absoluta para callback de NextAuth (Google). */
export function getGoogleSignInCallbackUrl(
  fallback = DEFAULT_POST_LOGIN_PATH,
): string {
  if (typeof window === "undefined") {
    return fallback;
  }

  const path = getPostLoginRedirectPath(fallback);
  return new URL(path, window.location.origin).href;
}
