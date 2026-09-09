# Plan: Verificar sucursales Dicotech (santafe/leon2)

## Objetivo
Confirmar que en `server-pasarela-de-pagos` (API Dicotech pruebas y prod) se usan sucursales `santafe` y `leon2` con IDs Zegucom **34** y **30** en todos los endpoints relacionados.

## Hallazgo (verificado)
- Fuente única: `src/services/branches.service.ts`
- `local` y `prod` → `["santafe", "leon2"]`
- Mapeo Zegucom: `santafe → 34`, `leon2 → 30`
- Fallback en memoria igual
- `resolveDicotechZegucomStoreId` alimenta get-product y create-purchase
- Test vs prod solo cambia `BASE_URL_API_DICOTECH` (.env.local / .env.prod); el mapeo de sucursales es el mismo

## Fuera de alcance
- Cambiar TechSmart u otras APIs
- Corregir IDs salvo que el usuario confirme inversión (si esperaba santafe=30)
