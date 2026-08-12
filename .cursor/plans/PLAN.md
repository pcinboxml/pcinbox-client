# Plan: quitar sombra sticky al llegar a posición natural — DONE

## Objetivo
Barra sticky de checkout sin sombra al llegar a su posición original.

## Cambio
`useStickyCheckoutActions.ts`: detección fiable (IO + scroll + resize) y clases explícitas
- flotando → sombra + borde
- natural → `shadow-none` + borde transparente

Aplica en confirma / opciones-entrega / resumen (usan el mismo hook).
