# Plan: Endurecer PDF cotización (sin items mochos)

## Objetivo
Evitar que en el PDF de cotización se corten filas/items/info de productos (y callouts) por salto de página; cada bloque se ve completo.

## Estado
Implementado en `Cotizacion.tsx`.

## Cambio aplicado
En `@react-pdf/renderer`, `wrap={false}` + `minPresenceAhead` en:
- Filas de producto (y columnas internas)
- Meta, divider, table header
- Totales, cards de entrega (minPresenceAhead ↑)
- Notas, servicio de ensamble, vigencia

También: la nota verde de ensamble usa `borderLeftColor` (no `borderColor`) para el acento izquierdo.

## Fuera de alcance
- Rediseño visual del PDF
- Backend / datos de cotización
- Otras exportaciones
