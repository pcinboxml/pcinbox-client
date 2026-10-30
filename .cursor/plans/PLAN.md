# Plan: aviso de cambios del armado

## Objetivo
El modal de precio, stock y demás cambios muestra cada aviso en una tarjeta, con scroll si no caben.

## Archivos
- src/app/arma-tu-pc-gamer/BuilderNotice.tsx
- src/app/arma-tu-pc-gamer/[nivel]/pc-build.module.css
- src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx

## Pasos
1. Separar cada nota en tipo, título y detalle.
2. Dibujar la lista dentro del modal y limitar su alto para que scrollee.
3. Pasar las notas como lista, sin juntarlas en un párrafo.

## Fuera de alcance
- Los otros modales del sitio.
- Cambiar las reglas que generan el aviso.
