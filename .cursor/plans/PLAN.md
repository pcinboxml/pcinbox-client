# Plan: Acceso a `/register` sin login

## Objetivo
Permitir `/register` (y forgotpassword) cuando no hay sesión válida; no bloquear por token expirado/huérfano en localStorage.

## Causa
`useProtectedRoute` usa `getAuthToken() || hasToken` sin validar expiración. Un token viejo redirige a `/principal`. El navbar marca `hasToken=false` si expiró pero no limpia el storage.

## Archivos
- `src/app/middleware/protectedRoute.tsx`
- `src/app/components/navbar/navbar.tsx` (limpiar sesión inválida)
- `src/app/components/navbarMobile/NavbarMobile.tsx` (mismo)

## Pasos
1. En el guard: solo “logueado” si hay token no expirado; si expiró → `clearAuthSession` + `setHasToken(false)`.
2. En navbar/mobile: al detectar token expirado o Google `unauthenticated` con leftovers, limpiar sesión.
3. No tocar catálogo ni otras categorías.

## Fuera de alcance
- Cambios en OAuth provider / NextAuth config.
