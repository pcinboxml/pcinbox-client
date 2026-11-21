# Fix overlap Total a pagar (resumen) — solo desktop

## Objetivo
El amontonamiento de **Total a pagar** con **Generar Factura** se corrige **solo en desktop** (≥1024px). Móvil/tablet quedan como antes.

## Archivos
- `src/app/resumen/page.tsx` — clearance solo si `matchMedia(min-width: 1024px)`
- `src/app/resumen/resumen.module.css` — min-height alto solo en `@media (min-width: 1024px)`; revertir móvil/tablet

## Fuera de alcance
- Cambios de layout en móvil/tablet.
