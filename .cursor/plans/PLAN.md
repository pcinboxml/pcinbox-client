# Plan: Orden de sucursales en tooltip + overlay

## Objetivo
1. En todos los tooltips “Stock por sucursal”, ordenar sucursales por proveedor:
   - `providerId` 2 (TechSmart): PCinBOX-GDL, luego PCinBOX-CDMX
   - `providerId` 3 (DicoTech): PCinBOX-León, luego PCinBOX-SFD
2. El overlay de cambio de sucursal en `/confirma-productos` cubre toda la pantalla (incluido navbar desktop) con fondo semioscuro.

## Archivos
- `src/app/utils/branchDisplay.ts` — orden fijo en `getFilteredBranchStocks`
- `confirma-productos.module.css` + `page.tsx` — portal a `body`, z-index 10040 (navbar real: 9999)

## Fuera de alcance
Cambiar filtros de sucursales, API de stock o el flujo de cambio de sucursal.
