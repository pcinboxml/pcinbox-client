# Plan: Íconos PDF envío personalizado / sucursal

## Objetivo
En cotización PDF: envío personalizado → imagen de carrito (como opciones-entrega); sucursal → imagen de casita/tienda (como opciones-entrega).

## Archivos
- Assets en `public/` si no existen (crear íconos simples)
- `Cotizacion.tsx` — `resolveShippingMethodLogoSrc`

## Pasos
1. Confirmar qué usa la UI (MdDirectionsCar / MdStore vs PNGs).
2. Asegurar assets PNG compatibles con react-pdf.
3. Mapear `envioLeon` y `sucursal` a esos assets (dejar de usar logo PCinBOX genérico).
