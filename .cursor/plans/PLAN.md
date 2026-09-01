# Plan: sync carrito sin saturación

## Objetivo
Carrito consistente en todas las páginas y navegación, sin spam al API ni errores 429.

## Salvaguardas implementadas
1. **Caché + dedupe**: una petición `getCart` en vuelo compartida; TTL 60s lecturas pasivas.
2. **Throttle pasivo**: navegar/abrir modal no repite red si caché < 5s.
3. **Mutaciones**: UI optimista → invalidate → confirmación server (sin throttle de 5s).
4. **cartSyncBus**: listado paginado solo refetch tras mutación, debounce 350ms.
5. **Sockets**: parchean memoria, no disparan `getCart`.
6. **useCartNavigationSync**: una sync suave por ruta; force solo en bfcache.

## Archivos clave
- `cartFetchCache.ts`, `cartSyncBus.ts`
- `useCartSync.ts`, `useCartNavigationSync.ts`, `useCartPagedList.ts`
- `wrapper.tsx`
