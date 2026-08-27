# Plan: texto de resultados por categoría

## Objetivo
En `result-search-category`, mostrar **"X resultados para [Categoría]"** solo cuando el usuario entra directamente a una categoría (`?categoryId=...`). Si llegó desde búsqueda global (`?name=...`), no mostrar ese texto.

## Archivos
- `src/app/utils/categoryBrowseMode.ts` (nuevo, helper compartido)
- `src/app/result-search-category/SearchCategoryContent.tsx`
- `src/app/result-search-category/SoftwareCategoryContent.tsx`

## Pasos
1. Helper `isDirectCategoryBrowse(categoryId, name)` y `formatCategoryResultsLabel(count, name)`.
2. En `SearchCategoryContent`: reemplazar "N productos" por el nuevo texto condicional.
3. Mismo criterio en `SoftwareCategoryContent` para categoría Software.

## Fuera de alcance
- Cambiar el título H3 de la categoría.
- Marca, favoritos u otras páginas que reutilizan estilos.
