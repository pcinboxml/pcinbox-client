# Plan: Clave (idProductExt) en modal productos dashboard

## Objetivo
Adjuntar a cada producto del modal de productos del dashboard su `idProductExt`, mostrado con label **clave**.

## Archivos
- `server-proveedores/src/controllers/sales.controller.ts` — select + map `idProductExt`
- `pcinbox_admin/.../sales.interface.ts` — tipar campo
- `pcinbox_admin/.../ShipmentGroupSection.tsx` — UI “clave …”

## Pasos
1. Incluir `idProductExt` en el select de `products` y en el payload.
2. Mostrarlo en meta de cada producto con label `clave` (todos los proveedores).

## Fuera de alcance
- Cambiar dicotech pills / precio (ya hechos)
- pcinbox-client
