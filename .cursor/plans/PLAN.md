# Plan: Ocultar filtros Software sin productos

## Objetivo
En categoría SOFTWARE, si no hay productos disponibles, ocultar filtros (sidebar Marcas / barra móvil Filtrar-Ordenar).

## Archivo
- `src/app/result-search-category/SoftwareCategoryContent.tsx`

## Pasos
1. Detectar vacío real: no loading, 0 productos, sin filtros activos.
2. Ocultar sidebar + mobile filter bar (y search/sort si aplica).
3. Mantener filtros visibles si hay filtros aplicados y 0 resultados (para poder resetear).
