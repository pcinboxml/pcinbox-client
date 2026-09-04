# Plan: blindaje multi-proveedor / multi-sucursal

## Objetivo
Evitar que estatus/fecha de un envío se asignen a productos de otro proveedor/sucursal por fallbacks incorrectos.

## Fixes
1. `getAllSales`: quitar fallback `shipments[0]` si la sale no tiene `shipmentId`.
2. `linkSalesToShipments`: no pegar todas las sales huérfanas al único shipment.
3. Client `orderDetailHelpers`: no mapear sale↔shipment por índice de arreglo.

## Fuera de alcance
- Separar shipments físicos del mismo store+provider (mismo paquete = mismo estatus, es intencional).
