# Plan: UX/UI detalles-pedido (entregas mixtas)

## Objetivo
Evitar confusión cuando hay muchos productos o métodos de entrega distintos: banner, entregas y lista de productos deben ser coherentes.

## Archivos
- `src/app/utils/orderDetailHelpers.ts` — helper por producto + chips del hero
- `src/app/detalles-pedido/[idDetallePedido]/page.tsx`
- `src/app/detalles-pedido/[idDetallePedido]/detallesPedido.module.css`

## Pasos
1. `getSaleDeliveryInfo` / `getOrderHeroDeliveryChips` por shipment.
2. Hero: subtítulo contextual + chips (domicilio, sucursal, digital) + contador productos.
3. Cada producto: badge de entrega + detalle (sucursal, paquetería, digital).
4. Sección entregas: intro cuando es mixta; ids para anclar desde productos.
5. Ajustes CSS (chips hero, badge producto, grid entregas).

## Fuera de alcance
Cambiar API/backend o historial de compras.
