# Plan: Paginación server detalles-pedido (4 por página)

## Objetivo
Reducir scroll y espacio en blanco: productos paginados 4 en 4 desde el server. Entregas y resumen siguen completos.

## Archivos
- `pcinbox-server`: `sales.controller.ts` — paginar `sales`, devolver `salesOverview` + `salesPagination`
- Client: `salesByUser.interface.ts`, `useDetallesPedido.tsx`, `page.tsx`, `orderDetailHelpers.ts`, CSS

## Pasos
1. API: `page` / `pageSize` (default 4); overview ligero para tarjetas de entrega.
2. Client: query `?page=`, paginador MUI, recarga al cambiar página.
3. Helpers usan `salesOverview` para agrupación de entregas; conteos desde `salesPagination`.
4. Quitar scroll forzado en lista; compactar tarjetas cuando hay pocos ítems.

## Fuera de alcance
Paginar historial de compras u otras páginas.
