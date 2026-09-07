# Plan: Columnas PDF sin descuadre

## Objetivo
Tabla de productos con columnas alineadas siempre (poca o mucha info): mismos anchos header/fila, cant./precios anclados, sin “flotación”.

## Archivos
- `styles.ts` (+ ajuste menor en `Cotizacion.tsx` si hace falta)

## Estado
Hecho: mismas columnas `colImg/colQty/colDesc/colUnit/colTotal` en header y filas (anchos fijos + descripción flexible).
