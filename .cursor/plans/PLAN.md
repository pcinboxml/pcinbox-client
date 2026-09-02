# Plan: tabla de stock por sucursal en /detailsProduct

## Objetivo
En `/detailsProduct/[idProduct]`, reemplazar la leyenda/tooltip de stock por una tabla visible (solo providers 2 y 3) y quitar chips “Envío rápido” / “Producto original”.

## Archivos a tocar
- `src/app/detailsProduct/[idProduct]/page.tsx`
- `src/app/detailsProduct/[idProduct]/detailsProduct.css`

## Pasos
1. Quitar el bloque de trust chips (`Envío rápido`, `Producto original`).
2. Quitar `BranchStockTooltip`, el label de stock agregado y la hint “Pasa el cursor…”.
3. Para `providerId` 2 (TechSmart) y 3 (Dicotech): renderizar tabla con sucursal + stock usando `getFilteredBranchStocks` / `shouldShowBranchStockTooltip`.
4. Para otros providers (p. ej. 1): dejar indicador de stock simple sin tooltip ni hint.
5. Estilos modernos de tabla alineados a tokens `dp-*`.

## Fuera de alcance
- Cambiar tooltip en cards/listados (`BranchStockTooltip`).
- Lógica de filtros en `branchDisplay.ts` (reutilizar la existente).
- Cambios en otras páginas de producto.
