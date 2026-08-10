# Plan: Filtros categoría Software

## Objetivo
Que búsqueda, marca, orden y paginación de la categoría SOFTWARE funcionen igual que en el resto de categorías, sin tocar el flujo de otras categorías/proveedores.

## Archivos
- `src/app/result-search-category/SoftwareCategoryContent.tsx` (único path SOFTWARE)

## Pasos
1. Unificar square + rectangular en un solo panel con la misma data filtrada.
2. Paginar fetch al server (máx. 50) hasta traer todos los productos por tipo.
3. Merge + sort global (precio / predeterminado) y paginación UI compartida (`softwarePage`).
4. Al cambiar vista o filtros, resetear página y limpiar keys legacy.
5. No modificar `SearchCategoryContent` ni APIs de otras categorías.

## Fuera de alcance
- Cambios en admin, checkout digital, u otros providers.
