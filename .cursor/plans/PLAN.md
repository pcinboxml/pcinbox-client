# Display por shipping_method en detalles de pedido

## Objetivo
Clasificar y mostrar entregas según `shipments.shipping_method`:
- `sucursal` → PCinBOX-León
- `envioLeon`, `estafeta`, `paqueteexpress` → domicilio + dirección + etiqueta del carrier
- `digital` → correo de `users.email`

## Archivos
- `src/app/utils/orderDetailHelpers.ts`
- `src/app/detalles-pedido/[idDetallePedido]/page.tsx`
- `src/app/interfaces/compras/salesByUser.interface.ts`
- `pcinbox-server/src/controllers/sales/sales.controller.ts` (solo incluir `customerEmail`)

## Fuera de alcance
- Cambiar cómo se guarda `storeId` en shipments
- Lógica de pagos/stock
