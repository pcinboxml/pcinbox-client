# Plan: $NaN en buscador global (QA)

## Causa
`Prisma.Decimal` se convertía mal con `bigIntToNumber` → objeto `{s,e,d}` en Redis → `Number(price)` = NaN en el overlay.

## Fix aplicado
- `server-proveedores/src/services/catalog-cache.service.ts`: Decimal → number; regenera índice si cache corrupto
- `products.controller.ts`: `bigIntToNumber` maneja Decimal
- `pcinbox-client` `formatCurrency`: nunca muestra `$NaN` (fallback 0)

## Deploy QA
1. Redeploy `server-proveedores` (rama redis2)
2. Opcional: `redis-cli -n 1 DEL ...` del key search-index (o esperar auto-regeneración)
3. Probar buscador "gabinete"
