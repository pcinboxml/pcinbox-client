# Plan: Alinear cant./precios en filas PDF

## Objetivo
Que cantidad, P. unitario y subtotal no “floten” arriba cuando la descripción es larga; centrarlos verticalmente en la fila.

## Archivos
- `styles.ts` (`tableRow` / celdas)

## Cambio
`alignItems: "center"` en `tableRow` (y padding consistente en celdas de monto).
