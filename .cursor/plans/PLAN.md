# Plan: favicon de antes y botones centrados

## Objetivo
La pestaña del navegador vuelve a usar el favicon anterior, sin el cuadro blanco. En móvil y tablet, Atrás y Continuar quedan centrados y del mismo ancho que el bloque de pago.

## Archivos
- `src/app/layout.tsx` — el icono de la pestaña apunta a `src/app/favicon.ico`
- `src/app/forma-de-pago/page.tsx` — los botones siguen el ancho del bloque de métodos de pago

## Fuera de alcance
- No se cambian los iconos de la app instalada (pantalla de inicio).
