# Plan: reducir 429 en getCart (checkout / pasarela)

## Objetivo
Evitar el rate limit (429) en `OPTIONS /cart/getCart` durante checkout y pasarela de pagos, reduciendo peticiones redundantes desde el cliente.

## Causa
- `useCheckoutBootstrap` llama `refreshCartFromServer({ force: true })` en cada paso del checkout.
- `useCheckoutLiveSync` vuelve a pedir `getCart` tras cada evento de socket (cron/pagos), aunque el carrito ya se actualizó en memoria.
- `getCartCached` con `force: true` no deduplica requests simultáneos.
- `invalidateCartFetchCache` en sockets invalida la caché y fuerza red de nuevo.

## Archivos a tocar
- `src/app/utils/cartFetchCache.ts` — dedupe in-flight + throttle en force
- `src/app/hooks/useCartSync.ts` — estabilizar `refreshCartFromServer` con useCallback
- `src/app/hooks/useCheckoutBootstrap.ts` — una sync por pathname, sin force agresivo
- `src/app/hooks/useCheckoutLiveSync.ts` — quitar getCart redundante; solo re-cotizar summary
- `src/app/hooks/useCatalogLiveSync.ts` — alinear caché con carrito en memoria (no invalidar)
- `src/app/components/navbar/useNavbar.tsx` — usar caché central en lugar de getCart directo

## Pasos
1. Mejorar `getCartCached`: dedupe concurrente aunque `force`, intervalo mínimo entre fetches.
2. Bootstrap checkout: sync una vez por ruta; pageshow conserva refresh forzado (throttled).
3. Live sync: no llamar `getCart`; usar productos ya parcheados + `fetchSummary`.
4. Catalog sync: `setCartFetchCache` tras parche local; eliminar `invalidateCartFetchCache` en sockets.
5. Navbar: rutear lectura del carrito por `useCartSync`.

## Fuera de alcance
- Configuración CORS/rate limit en nginx/backend (pcinbox-server-prod).
- Proxy Next.js hacia el API.
