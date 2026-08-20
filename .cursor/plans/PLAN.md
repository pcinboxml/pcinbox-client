# Plan: Fix detalles-pedido vacío + scroll al paginar

## Objetivo
1. `/detalles-pedido/[id]` debe mostrar productos cuando la orden está pagada aunque los envíos no estén todos completados.
2. Paginador bottom: al cambiar página, scroll al top del listado de productos (debajo de la sticky bar).

## Archivos
- `src/app/utils/orderDetailHelpers.ts` — modo `in_progress`; `canViewOrderDetails` con `orderStatus`
- `src/app/detalles-pedido/[idDetallePedido]/page.tsx` — scroll post-carga; hero en proceso
- `src/app/detalles-pedido/[idDetallePedido]/detallesPedido.module.css` — `scroll-margin-top` en `.productsCard`

## Pasos
1. `resolveOrderDetailMode`: paid + envíos incompletos/vacíos → `"in_progress"` (no `null`/EmptyState).
2. Hero: subtítulo/ícono coherentes con “en proceso”.
3. Paginación: marcar scroll pendiente → ejecutar tras `productsLoading === false` + `scroll-margin-top`.

## Fuera de alcance
Rediseño, commits, cambios de API.
