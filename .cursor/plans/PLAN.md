# Plan: Fecha de entrega = statusChangedAt

## Objetivo
En `/detalles-pedido/[idDetallePedido]`, todas las “Fecha de entrega” usan `shipments.statusChangedAt` del envío de esa orden/producto.

## Estado
Implementado.

## Cambios
- Helpers en `orderDetailHelpers.ts` (`getOrderDeliveryTimestamp`, `getSaleStatusChangedAt`, etc.).
- Resumen del pedido, cards de domicilio/sucursal/digital y meta de cada producto.
- Socket: actualiza `statusChangedAt` en vivo; pasarela lo emite al cambiar estatus.
- Interface `SalesByUserI.shipments.statusChangedAt`.

## Nota
Si aún no hay cambio de estatus, se muestra “Pendiente”. `getSalesByUser` ya serializa el shipment completo; requiere columna + `prisma generate` en pcinbox-server.
