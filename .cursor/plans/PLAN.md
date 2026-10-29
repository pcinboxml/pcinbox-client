# Plan: todos los select del armado flotan

## Objetivo
En los tres niveles, cualquier select del armado abre sus opciones flotando encima, sin empujar lo que está debajo.

## Archivos
- src/app/arma-tu-pc-gamer/floatingSelect.tsx
- src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx
- src/app/arma-tu-pc-gamer/[nivel]/pc-build.module.css
- src/app/arma-tu-pc-gamer/useBuilderQuote.tsx

## Pasos
1. Usar el mismo menú flotante para ordenar, marca, socket, memoria, bodega y la lada de la cotización.
2. Mantener marca y bodega con varias opciones marcables.
3. Cerrar al elegir una sola opción, al pulsar fuera o con Escape.

## Fuera de alcance
- Las marcas y bodegas de escritorio que ya se ven como fichas, no como select.
- El diseño del resto de la página.
