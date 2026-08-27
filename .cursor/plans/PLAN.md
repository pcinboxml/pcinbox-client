# Plan: scroll filtros = espacio visible restante

## Objetivo
El sidebar de filtros debe mostrar **todo** su contenido con scroll propio, sin depender del scroll de la página.

## Causa
`max-height: calc(100dvh - 190px)` asume que el sidebar ya está pegado arriba; con banner/header encima, la caja se alarga debajo del fold y el scrollbar queda fuera de vista.

## Archivos
- Hook `useStickySidebarMaxHeight` (o similar)
- `SearchCategoryContent.tsx`, `MarcaContent.tsx`, `SoftwareCategoryContent.tsx` si aplica
- CSS sidebar desktop

## Pasos
1. Calcular `maxHeight = innerHeight - getBoundingClientRect().top - padding` en scroll/resize.
2. Aplicar al `aside.sidebar`.
3. Mantener `overflow-y: auto`.

## Fuera de alcance
- Rediseño del layout/banner.
