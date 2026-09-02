# Plan: “orden” en emails + Ver detalles

## Estado
Hecho.

## Cambios
1. Plantillas/correo: “pedido” → “orden” (delivery + purchase confirmation)
2. `canViewOrderDetails`: solo si **todos** los productos están `entregado` o `cancelado` (ya no por solo estar pagada)
3. `resolveOrderDetailMode`: no abre detalle mientras haya envíos en proceso

## Archivos
- `server-pasarela-de-pagos/src/templates/deliveryStatusEmail.ts`
- `server-pasarela-de-pagos/src/templates/purchaseConfirmationEmail.ts`
- `server-pasarela-de-pagos/src/services/*-email*.ts`
- `pcinbox-client/src/app/utils/orderDetailHelpers.ts`
- `pcinbox-client/src/app/historial-de-compras/page.tsx` (copy)
