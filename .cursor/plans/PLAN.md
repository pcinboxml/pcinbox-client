# Plan: el buscador del listado no mueve el scroll

## Objetivo
En desktop, escribir en "Buscar..." filtra los productos sin desplazar ni sacudir la página.

## Archivos
- `src/app/result-search-category/SearchCategoryContent.tsx`
- `src/app/marca/[marcaName]/MarcaContent.tsx`
- `src/app/result-search-category/SoftwareCategoryContent.tsx`
- `src/app/result-search-category/result-search-category.module.css`

## Pasos
1. Si el único filtro que cambió es el texto de búsqueda, no llamar al scroll del encabezado ni al de cambio de página.
2. En software, actualizar la búsqueda en la URL sin ese scroll.
3. Quitar el ancla de scroll del navegador en la rejilla, para que al desaparecer tarjetas no tire la página.

## Fuera de alcance
- Ordenar, cambiar de página o aplicar marca/bodega sigue llevando al encabezado del listado.
