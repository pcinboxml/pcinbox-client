# Plan: 404 full-bleed sin chrome

## Objetivo
La página 404 ocupa toda la pantalla: sin navbar ni footer, solo contenido 404 + botón Regresar.

## Archivos
- `src/app/not-found.tsx` — entry App Router + metadata
- `src/app/components/notFound/NotFoundView.tsx` — UI full viewport + Regresar
- `src/app/components/notFound/notFound.module.css`
- `src/app/wrapper.tsx` — oculta navbar/footer/FAB vía `data-full-bleed-404`

## Hecho
1. Overlay fixed a pantalla completa (cubre chrome al instante).
2. Flag DOM para que wrapper quite navbar, footer y FAB.
3. Botón Regresar: `history.back` si hay referrer del mismo origen; si no, `/principal`.

## Fuera de alcance
- error.tsx / global-error
