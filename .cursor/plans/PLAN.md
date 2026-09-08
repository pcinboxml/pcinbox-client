# Fix: paginado al elegir coincidencia del buscador global

## Causa
En `/result-search-category` el componente no siempre se remonta al cambiar solo la query. Si el usuario estaba en `page>1` y elige una coincidencia (`single=1`), el state de `page` queda alto y el producto (única página) no se ve.

## Hecho
- Al cambiar `idProduct|name|categoryId|single` → `setPage(1)`
- Si `page` > totalPages → forzar 1
- Con `single=1` no persistir `page` en la URL
- Comentario en `buildResultsUrl` (overlay/móvil)

## Fuera de alcance
- Ranking del buscador
