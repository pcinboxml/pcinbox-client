# Plan: QA OpenPay — webhook / cola / auto-cancel

## Causas en los logs
1. **`Custom Id cannot contain :`** → BullMQ `jobId: post-payment:${id}` (inválido). Ya corregido a `post-payment-${id}`.
2. **Cola falla → sync** → el post-pago igual corre, pero el error ensucia logs.
3. **`[auto-cancel] … Error al auto-cancelar orden`** → mensaje genérico (a menudo columna `cancelReason` faltante en QA o error OpenPay mal parseado). Mejorado el extractor.
4. **Orden 462 pending** → webhook no aplicó (server caído / event perdido / `amount_mismatch`). Nuevo endpoint de reconciliación.

## Deploy QA
1. SQL: `ALTER TABLE \`order\` ADD COLUMN cancelReason TEXT NULL;` (si no está).
2. Desplegar pasarela + `pm2 restart`.
3. Reconciliar 462:
   `POST /api/v1/openpay/admin/reconcileOpenPayOrder` body `{ "idOrder": 462 }`
   Si monto no cuadra: `{ "idOrder": 462, "force": true }`

## Fuera de alcance
- Cambiar llaves OpenPay del VPS.
