# Reconfig entrega: detectar al volver con navegador

## Objetivo
Al volver con flechas del navegador a /resumen (u otro paso checkout), detectar bloques nuevos sin entrega configurada sin recargar.

## Causa
- `useCheckoutBootstrap` solo sincroniza carrito una vez por pathname (`cartSyncedForPathRef`).
- Al volver a `/resumen` vía forward, no re-fetch carrito ni draft.
- bfcache no re-ejecuta efectos.

## Fix
- Re-sincronizar carrito al entrar a ruta checkout (reset ref al salir).
- `useDeliveryReconfiguration`: refresh en pathname checkout + pageshow (bfcache).
- `getDraft({ force: true })` en refresh de reconfig.

## Archivos
- `useCheckoutBootstrap.ts`
- `useDeliveryReconfiguration.ts`

## Fuera de alcance
- Cambiar lógica de evaluación de grupos.
