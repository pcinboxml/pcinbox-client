// hooks/useProtectedRoute.ts
"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import { clearAuthSession, getAuthToken, getAuthUserId } from "../utils/authStorage";
import { isTokenExpired } from "../utils/authToken";

// Rutas que son SOLO para invitados (no logueados).
// Si un usuario logueado intenta acceder, será redirigido.
const guestOnlyRoutes = ["/register", "/forgotpassword"];

function isGuestOnlyRoute(pathname: string): boolean {
  if (guestOnlyRoutes.includes(pathname)) return true;
  return pathname.startsWith("/register/");
}

// Opcional: Rutas que son SOLO para usuarios logueados.
// Si un invitado intenta acceder, será redirigido.
// Esto es útil si en el futuro tienes páginas como /perfil, /ajustes, etc.
const protectedRoutes: string[] = []; // <-- Deja esto vacío por ahora. /principal no va aquí.

function hasValidSession(): boolean {
  const token = getAuthToken();
  if (token) {
    if (isTokenExpired(token)) {
      clearAuthSession();
      return false;
    }
    return true;
  }
  // Sesión por cookie httpOnly: el JWT no vive en JS; el perfil en memoria
  // (idUser) lo fija hydrateAuthFromCookie / handoff de Google.
  return Boolean(getAuthUserId());
}

export default function useProtectedRoute() {
  const router = useRouter();
  const pathname = usePathname();
  const { hasToken, setHasToken } = useTheContext();

  useEffect(() => {
    const guestOnly = isGuestOnlyRoute(pathname);
    const isProtectedRoute = protectedRoutes.includes(pathname);
    const isLoggedIn = hasValidSession();

    // Token huérfano/expirado: alinear el flag de contexto.
    // Mientras hasToken === null (hidratación en curso) no se toca.
    if (!isLoggedIn && hasToken === true) {
      setHasToken(false);
    }

    // --- LÓGICA PARA USUARIOS AUTENTICADOS (sesión válida) ---
    if (isLoggedIn) {
      // Si está logueado y trata de acceder a una ruta SOLO para invitados,
      // lo redirigimos a la página principal.
      if (guestOnly) {
        router.replace("/principal");
      }
      // Si está en /principal o cualquier otra ruta, lo dejamos pasar.
    }
    // --- LÓGICA PARA USUARIOS NO AUTENTICADOS (sin sesión válida) ---
    else {
      // Si NO está logueado y trata de acceder a una ruta PROTEGIDA,
      // lo redirigimos a la página de registro.
      if (isProtectedRoute) {
        router.replace("/register");
      }
      // Si está en /principal, /register o /forgotpassword, lo dejamos pasar.
    }
  }, [pathname, router, hasToken, setHasToken]);
}
