# Plan: Fix layout PDF cotización (sin solapes)

## Objetivo
Que el PDF de cotización se vea bien con cualquier cantidad/tamaño de productos y bloques de entrega (carrito o comprar ahora), sin textos encima de otros.

## Archivos
- `Cotizacion.tsx`
- `styles.ts`

## Pasos
1. Quitar `wrap={false}` donde comprime la sección de entrega.
2. Evitar widths `%` + textAlign right que se solapan en react-pdf; usar filas en columna o flex estable.
3. Separar totales del último producto (evitar que floten sobre filas largas).
4. Cards de entrega con flujo vertical claro y márgenes.

## Estado
Hecho: filas de producto pueden paginar; totales en bloque estable; entrega en cards apiladas (label encima de valor) sin widths % ni wrap={false} del bloque completo.
