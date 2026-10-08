# Plan: Loading al Aplicar filtros (móvil/tablet)

## Hecho
- Draft/aplicar solo si `isMobileFilters` (≤1199px). Desktop sigue en vivo.
- Al pulsar **Aplicar filtros**: `applyingFilters` → página muestra "Cargando..." / spinner.
- Botón pasa a "Aplicando..." y se deshabilita brevemente (~400ms).
- Archivos: SearchCategoryContent, MarcaContent, SoftwareCategoryContent.
