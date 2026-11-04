# Plan: el socket no mueve filtros ni página en el resto del catálogo

## Objetivo
Un cambio de precio o stock en vivo no saca productos de la lista que el usuario ya está viendo, ni lo regresa a la página 1. Los filtros y la página se quedan.

## Archivos
- `src/app/result-search-category/SearchCategoryContent.tsx`
- `src/app/result-search-category/SoftwareCategoryContent.tsx`
- `src/app/marca/[marcaName]/MarcaContent.tsx`
- `src/app/hooks/products.ts`

## Pasos
1. En esas listas, el socket solo actualiza precio y stock de las tarjetas ya cargadas.
2. En categoría, si la página actual ya no existe, quedarse en la última página que sí tiene productos, no volver a la 1.

## Fuera de alcance
- El armador, que ya quedó corregido.
- El admin: el punto de venta, cotizaciones y el catálogo interno ya parchan en el lugar y conservan la página.
- Sugerencias del buscador: ahí sí se oculta lo que ya no se puede comprar.
