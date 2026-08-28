# Filtros móviles /reservas/historial como result-search-category

## Hecho
- Móvil/tablet (`≤1199px`): barra fija **Filtrar** (mismo estilo que `result-search-category` / `historial-de-compras`)
- Click → drawer derecha con Búsqueda, Estado, Desde, Hasta + Limpiar + Aplicar
- Desktop: filtros en card superior como antes
- Dot rojo en Filtrar si hay filtros activos

## Archivos
- `src/app/reservas/historial/page.tsx`
- `src/app/reservas/historial/historial-reservas.module.css`