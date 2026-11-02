# Plan: Buscar no hereda filtros

## Objetivo
Al pulsar Buscar o Enter en el buscador global, el listado muestra las coincidencias del término aunque la página ya tuviera filtros (marca, sucursal, socket, regulador, texto interno).

## Archivos
- src/app/components/searchProduct/SearchProductDesktop.tsx
- src/app/components/searchProduct/SearchProductMobile.tsx
- src/app/components/advancedSearchOverlay/AdvancedSearchOverlay.tsx
- src/app/result-search-category/SearchCategoryContent.tsx

## Pasos
1. Esas búsquedas de listado llevan `fresh=1`. El clic en una sugerencia de producto no.
2. Al ver `fresh=1`, la página suelta los filtros que ocultan productos y no los vuelve a escribir en la URL.
3. El orden guardado se conserva. Los filtros que el usuario aplique después en ese listado sí siguen funcionando.

## Fuera de alcance
- La vista de un solo producto elegido en una sugerencia.
- Cambiar qué productos devuelve el API.
