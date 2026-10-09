# Plan: merge `theme` → `validateAll`

## Objetivo
Integrar todos los cambios de `theme` (temas UI, empty/loading, etc.) en `validateAll`.

## Resolución de conflictos
- `useDeliveryReconfiguration.ts` → se conserva la de `validateAll` (sync de grupos/carrito).
- `useResumen.tsx` → lógica de `validateAll` + comentario de theme.
- `PLAN.md` → este plan del merge.

## Fuera de alcance
- Push a remoto (salvo petición explícita).
