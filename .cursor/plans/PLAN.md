# Plan: Spinner de eliminar solo en esa línea

## Objetivo
Al eliminar un producto en `/confirma-productos` y `/resumen`, el spinner va solo en ese botón. Los demás se deshabilitan hasta que termine la petición (éxito o error).

## Archivos
- `utils/checkoutStorage.ts` — key de línea
- `confirma-productos/useConfirmaProductos.tsx`, `gridConfirmaProductos.tsx`, `ConfirmaProductCards.tsx`
- `resumen/useResumen.tsx`, `gridResumen.tsx`, `ResumenProductCards.tsx`

## Fuera de alcance
Cambiar qty, sucursal overlay o el API de remove.
