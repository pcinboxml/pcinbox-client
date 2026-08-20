# Plan: Modernizar items del historial de compras

## Objetivo
Mejorar legibilidad y aspecto de cada producto en `/historial-de-compras`: tracking de paquetería, entrega, estado, precios.

## Archivos
- `src/app/historial-de-compras/page.tsx`
- `src/app/historial-de-compras/historial-de-compras.module.css`

## Pasos
1. Reestructurar JSX del item (header, panel entrega, tarjeta tracking, footer).
2. CSS: tarjetas, badges, tipografía y responsive.
3. Reutilizar `formatShipmentMethodLabel` para nombres de paquetería.

## Fuera de alcance
- Cambios en API/backend del historial.
