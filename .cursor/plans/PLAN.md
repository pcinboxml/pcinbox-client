# Plan: Pular modales cotización vs ensamble

## Objetivo
Que el modal de contraseña especial y los de cupo/éxito/error de cotización no se oculten ni se pisen entre sí.

## Hecho
1. Fases: `idle → assembly → generating → result`
2. En `assembly`, cupo/éxito/error no pueden abrir modal
3. Cierra ensamble → paint → luego PDF/save → recién entonces resultado
4. `flowId` invalida respuestas viejas; botón bloqueado en assembly/generating

## Archivos
- `src/app/confirma-productos/useConfirmaProductos.tsx`
