# Plan: Ocultar datos de envío en sucursal (PDF)

## Objetivo
Si el método es **Recoger en sucursal**, no mostrar costo de envío, seguro ni domicilio en el PDF. Esos datos solo para paquetería (PE/Estafeta), seguro y envío personalizado.

## Archivos
- `Cotizacion.tsx` — render condicional por método
- (opcional) totals: ocultar fila Envío si `shippingTotal === 0`

## Fuera de alcance
- Cambiar validaciones del flujo de checkout
