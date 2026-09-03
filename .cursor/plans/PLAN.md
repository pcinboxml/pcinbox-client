# Plan: alinear sales ↔ shipments (estatus envío)

## Estado
Implementado.

## Qué quedó
- Helper `shipment-status-sync.service.ts`: al cambiar estatus actualiza **siempre** `shipments.status` + `statusChangedAt` y **todas** las `sales` del mismo envío (`shipStatus` + `statusChangedAt`).
- `updateStatusShipByOrden` usa ese helper (falla si la sale no tiene shipmentId).
- Webhook de pago también sincroniza sales.shipStatus al setear shipments.
- Admin actualiza en UI todos los productos del mismo envío.
- Backfill local ejecutado: `scripts/sync-sales-shipments-status.sql`.

## Ops QA/PROD
1. ALTER columnas si faltan (`scripts/add-statusChangedAt.sql`).
2. Correr `scripts/sync-sales-shipments-status.sql`.
3. `prisma generate` + reiniciar pasarela / proveedores / pcinbox-server.
