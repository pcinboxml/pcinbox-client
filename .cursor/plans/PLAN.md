# Plan: Reforzar scroll por page (sin pelearse con resets locales)

## Objetivo
Que cada page respete su scroll al navegar/recargar. Evitar que resets locales (`scrollToTopRobust`, `scrollIntoView`) o herencia del contenedor dejen el scroll “donde no debería”.

## Problema probable
1. Varias pages fuerzan scroll al montar/cambiar page.
2. Restauración global y resets locales se pisan.
3. `#scroll-container` hereda scroll entre rutas si la restauración falla o llega tarde.

## Enfoque
1. API central en `scrollUtils` (gate + routeKey por identidad) ✅
2. Restore con hold/reassert ✅
3. Quitar scroll forzado de `PaginationComponent` y canal `useListViewRestore` ✅
4. Gate en `scrollIntoView` / `scrollToTopRobust` locales ✅

## Archivos
- `src/app/utils/scrollUtils.ts`
- `src/app/services/useScrollRestauration.tsx`
- Call sites agresivos en category/marca/favorites/historial/review/pagination
