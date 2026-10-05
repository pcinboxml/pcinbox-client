# Plan: bug /resumen al borrar productos (no deja confirmar)

## Estado
Hecho (fix de carrera + prune).

## Causa
Tras borrar en `/resumen`, `refreshDeliveryState()` reevaluaba con `productsToShow` stale (líneas ya borradas), podía reescribir el snapshot y dejar el checkout “sucio” (grupos/entrega), bloqueando Confirmar orden.

## Fix
1. `refresh(productsOverride?)` usa el carrito ya actualizado
2. Poda `optionEnvio` UI de grupos huérfanos
3. `saveDraft({})` para prune de deliveryGroups en servidor
4. Snapshot alineado al carrito post-borrado
5. `useResumen` pasa `remaining` / `nextProducts` a refresh + summary
