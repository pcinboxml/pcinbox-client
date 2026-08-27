# Plan: scroll interno en sidebar de filtros

## Objetivo
Que el contenedor de filtros (Marcas, Tipo de memoria, etc.) tenga scroll propio y no obligue a scrollear toda la página.

## Archivos
- `src/app/result-search-category/result-search-category.module.css`
- Revisar markup del `aside`/sidebar en `SearchCategoryContent.tsx` (y Marca si reutiliza estilos)

## Pasos
1. Localizar `.sidebar` / contenedor sticky.
2. Limitar altura (viewport / sticky) y `overflow-y: auto`.
3. Verificar desktop; móvil drawer si aplica.

## Fuera de alcance
- Cambiar lógica de filtros.
