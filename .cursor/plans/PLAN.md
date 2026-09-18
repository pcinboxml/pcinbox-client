# Plan: sync total cron + solo `price`

## Objetivo
1. Precio final: **solo** `price` (tabla products). Sin `providerPrice`.
2. Ninguna page fuera de sync con `updatedStockCron`.

## Hecho
- Quitado fallback `providerPrice` (client + admin + POS).
- Client: BranchSelector live, `dataCartStorege` + localStorage guest, listas ya suscritas.
- Admin: FormProduct setValue price/stock, UploadImgProvider2 live+submit resolve, BulkUpload patch + resolve al submit.

## Límites aceptables
- Meta OG SSR (no UI interactiva)
- Hooks muertos no montados (`usePcGamers`, `useReview`)
- Páginas de proveedor aún no fetchadas (no están en memoria)
