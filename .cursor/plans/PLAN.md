# Plan: Dark — resaltar acento gris

## Objetivo
En tema oscuro, el gris `#808080` en botones, tags, chips y acentos se pierde sobre fondos oscuros. Añadir borde/contorno para que resalten.

## Hecho
1. Tokens dark: `--app-brand-outline`, `--app-brand-edge`, soft/glow más visibles, `--app-brand-on-dark`.
2. `globals.css`: fills brand con borde/edge; texto acento más claro; chips/badges con inset border; soft backgrounds con contorno.
3. Ajustes: badge carrito, sidebar logout, rating summary, checkout deleteBtn, SelectDomicilio.

## Fuera de alcance
- Light theme
- Volver al rojo
- MP/OpenPay status pages
