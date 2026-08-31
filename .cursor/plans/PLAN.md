# Filtro de sucursales en `/result-search-category`

## Objetivo
Agregar 4 checkboxes de sucursales (DicoTech: `leon2`, `santafe`; TechSmart: `GDL`, `CDMX`) para mostrar solo productos con stock > 0 en alguna de las sucursales seleccionadas. Responsive (sidebar desktop + drawer mobile).

## Estado
Implementado.

## Archivos
- `src/app/utils/branchStockFilters.ts` — opciones + match OR
- `src/app/result-search-category/SearchCategoryContent.tsx` — estado, URL, UI
- `src/app/result-search-category/result-search-category.module.css` — checkbox + spacing

## Fuera de alcance
- SoftwareCategoryContent / página de marca / backends
