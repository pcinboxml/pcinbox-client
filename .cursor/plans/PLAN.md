# Plan: Sales ↔ Shipments sin revolvedero

## Objetivo
Registrar cada pedido de forma trazable: 1 sale por línea de carrito, shipments agrupados por proveedor/tienda/método de envío (y 1 shipment por licencia digital), con vínculo `sales.shipmentId` determinístico — no por índice de array.

## Cambios
1. `shipments.groupKey` — clave estable `{store}-{provider}[-digital][::product:{id}]`
2. Unificar creación en `createOrderSalesAndShipments` (OpenPay + MercadoPago)
3. Webhook `linkSalesToShipments`: solo rellenar nulls, emparejar por `groupKey`, sin índices
4. `buildShipmentCreateRowsForProductLines` incluye `groupKey` (compat)
5. Retry pago: copiar `groupKey` y re-vincular sales por mapa old→new shipment

## Modelo
- **Sale** = 1 línea producto (productId, qty, total)
- **Shipment** = 1 bloque de entrega (proveedor + tienda + método + costos); digital = 1 producto
- **groupKey** = identidad del bloque; sale apunta al shipment correcto

## Fuera de alcance
- Backfill masivo de pedidos históricos
- Campo categoría en sales/shipments (categoría sigue en products)
