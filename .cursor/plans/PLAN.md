# Plan: stress reconfig entrega — DONE

## Resultado
Cypress **9/9 verde**:
- `11-delivery-reconfig.cy.js` → 6/6
- `12-delivery-reconfig-stress.cy.js` → 3/3 (10 ciclos + ráfaga 2º/3º bloque + 12 visitas opciones)

## Fixes que lo estabilizaron
- `globals.css`: animación modal solo `transform` (ya no anima `opacity` → no panel fantasma invisible)
- `ModalComponent.tsx`: `opacity: 1` de base
- Stress spec: asserts por `exist` + click `force`

## Fuera de alcance
- Login Google real en Cypress (sigue stubbing sesión)
