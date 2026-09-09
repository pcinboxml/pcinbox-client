# Plan: Fix tipado useShipmentStatusSocket en detalles-pedido

## Objetivo
Corregir el error de build: el handler no acepta `ShipmentStatusPayload` porque `idShipment` puede ser `number | null | undefined`.

## Archivos
- `src/app/detalles-pedido/[idDetallePedido]/useDetallesPedido.tsx`
- Posiblemente `shipmentStatusBus` / tipos relacionados si hace falta alinear el callback

## Pasos
1. Tipar el handler con `ShipmentStatusPayload`.
2. Guardar temprano si faltan `idShipment` / `idOrder` / `status`.

## Fuera de alcance
- Cambios de UI o lógica de negocio del pedido
