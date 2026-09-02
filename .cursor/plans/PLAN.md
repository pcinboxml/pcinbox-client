# Plan: Razón de cancelación (client + admin)

## Objetivo
Al cancelar (client y admin), pedir una razón escrita, guardarla en `order.cancelReason` y mostrarla en historial/detalles (client) y modal de orden (admin).

## Hecho
1. Columna `order.cancelReason` en schemas (pasarela, pcinbox-server, proveedores) + ALTER aplicado.
2. Persistencia en cancel client (`/orders/cancelOrder`), admin cancel y `updateStatusShipByOrden` → auto-cancel.
3. Client: modal con textarea obligatorio; se muestra en historial y detalles.
4. Admin: `ShipCancelReasonModal` al poner `cancelado`; se muestra en `DataProducts`.

## Pendiente operativo
- Reiniciar `server-proveedores` y correr `npx prisma generate` (el engine está bloqueado por el proceso en ejecución).
- Reiniciar pasarela / pcinbox-server para cargar el client Prisma nuevo.

## Fuera de alcance
- Cambiar ventana 24 h / lógica de reembolso.
- Motivo por producto (solo a nivel orden).
