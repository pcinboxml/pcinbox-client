# Fix: botón + faltante en BranchSelector

## Objetivo
Restaurar visibilidad del botón `+` en el selector de cantidad por sucursal.

## Causa
`CartQtyInput` sí renderiza `Plus`, pero el contenedor se encoge en el flex de `QuantityCartRow` y el `<td overflow:hidden>` recorta el lado derecho (el `+`).

## Archivos
- `src/app/components/UI/CartQtyInput.tsx`
- `src/app/components/branchSelector/BranchSelector.tsx`

## Pasos
1. Evitar shrink del control (`shrink-0`).
2. Quitar/ajustar `overflow: hidden` del td de acciones.
3. Asegurar espacio mínimo para qty + carrito.

## Fuera de alcance
- Cambios de lógica de stock/cantidad.
