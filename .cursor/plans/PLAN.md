# Plan: modal stock insuficiente (UX)

## Hecho
- Parsea 1..N ítems `SKU (almacén N): existencia X, solicitado Y`
- Modal con imagen, nombre, badges disponible/pedido y lista scrollable
- CTA “Revisar productos” → `/confirma-productos`
- Cableado en interceptor de pagos (+ API principal)

## Fuera de alcance
- Cambiar contrato del API de pagos
- Validación preventiva antes del click
