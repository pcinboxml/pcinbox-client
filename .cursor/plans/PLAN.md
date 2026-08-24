# Plan: Auth guard en todas las páginas + sidebar reservas

## Problemas
1. Faltan páginas con modal de sesión (historial reservas, write-review, detalles-pedido).
2. `/reservas/mantenimiento` usa `isLoggedIn` local (solo mount); al iniciar sesión en navbar no aparece el sidebar.

## Archivos
- `useAuthGuard.ts` — opción `required: false` para carrito invitado
- `useIsLoggedIn.ts` — estado reactivo desde `hasToken`
- `reservas/historial`, `write-review`, `detalles-pedido`, `ordenes`
- `reservas/mantenimiento/page.tsx`, `reservas/mantenimiento/[id]/page.tsx`

## Pasos
1. `useAuthGuard({ required })` y hook `useIsLoggedIn`.
2. Aplicar guard en páginas faltantes.
3. Sidebar reservas condicionado a `useIsLoggedIn()`.
