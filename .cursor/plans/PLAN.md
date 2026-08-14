# Plan: botones Atrás checkout más visibles

## Objetivo
Los botones "Atrás" (y el secundario débil de confirma) se pierden con `border` + fondo blanco. Darles contraste sin competir con el CTA rojo.

## Estilo
Outline marca: borde 2px `#B92B3D`, texto marca, fondo blanco, `font-semibold`, hover suave.

## Archivos
- `confirma-productos/page.tsx` (Vaciar/Cancelar — mismo estilo secundario)
- `opciones-entrega/page.tsx` (Atrás)
- `forma-de-pago/page.tsx` (Atrás)
- `resumen/page.tsx` (Atrás)

## Fuera de alcance
- "Agregar domicilio" y otros botones secundarios no pedidos
