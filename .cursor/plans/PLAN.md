# Plan: carga al continuar la cotización

## Objetivo
Al pulsar Continuar en los datos de la cotización, el botón muestra que está generando el PDF y no se puede pulsar otra vez hasta que termine.

## Archivos
- src/app/arma-tu-pc-gamer/useBuilderQuote.tsx

## Pasos
1. Marcar el botón Continuar como cargando en cuanto empieza a generar la cotización.
2. Mantener esa carga hasta el modal de éxito o de error.
3. Devolver la promesa del botón para que el modal no corte el efecto al instante.

## Fuera de alcance
- El diseño del modal.
- Agregar al carrito.
