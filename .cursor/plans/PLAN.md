# Favoritos: deshabilitar compra sin stock / inactive

## Objetivo
En `/favorites`, deshabilitar Agregar y Comprar ahora si:
- provider 2/3: stock 0 en ambas sucursales relevantes
- provider 1: stock 0
- o `active = 0`

## Hecho
- `productPurchaseAvailability.ts` — `isProductPurchaseDisabled`
- Favoritos: botones Agregar + Comprar Ahora deshabilitados + guard en handlers
- Hidratación también sincroniza `stock`/`active` desde proveedores

## Fuera de alcance
- Eliminar favoritos automáticamente
- Cambiar criterio en result-search-category
