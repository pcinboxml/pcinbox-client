# Fix hydration mismatch en useAuthGuard

## Objetivo
Eliminar el error de hidratación en `/historial-de-compras` (y demás páginas protegidas) causado porque el servidor renderiza loading y el cliente renderiza contenido al leer `localStorage` en el estado inicial.

## Causa
`readInitialAuthState()` devuelve `null` en SSR pero `true` en el primer render del cliente si hay token válido → HTML distinto.

## Archivos
- `src/app/hooks/useAuthGuard.ts`

## Pasos
1. Inicializar `isAuthenticated` siempre en `null` (SSR y cliente iguales).
2. Resolver sesión solo en `useEffect` post-mount (ya existe la lógica).
3. Eliminar `readInitialAuthState`.

## Fuera de alcance
- Cambios en navbar / Google OAuth.
- Refactor de loading UI en cada página.
