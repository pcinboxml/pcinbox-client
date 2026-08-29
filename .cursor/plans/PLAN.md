# Precios del buscador global vs app

## Hecho
- Causa: buscador global (`enterprise-search`) no recibía patches del socket; React Query cacheaba 2 min.
- `useCatalogLiveSync` ahora actualiza todas las queries `enterprise-search` (overlay desktop + móvil).
- `staleTime` de búsqueda bajado a 15s para acercarse más a BD/Redis.

## Nota
Si el índice Redis del server sigue viejo hasta invalidar, un redeploy con invalidación cross-service (ya en redis2) sigue siendo necesario en VPS.