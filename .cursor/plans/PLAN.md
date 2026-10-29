# Plan: el modal de cotización no se queda cargando

## Objetivo
Cuando el PDF ya se generó, el modal de datos se sustituye por el de éxito o el de error. No se queda girando.

## Archivos
- src/app/arma-tu-pc-gamer/useBuilderQuote.tsx

## Pasos
1. Hacer que cada aviso de esta cotización reemplace al modal que ya está abierto.
2. Así el de éxito o el de error aparecen en cuanto termina la descarga.

## Fuera de alcance
- El diseño del modal.
- Agregar al carrito.
