# Plan: Correo de compra — envíos duplicados

## Objetivo
En el email de confirmación, mostrar correctamente el envío **por bloque** (como en `/opciones-entrega`), sin repetir la misma etiqueta N veces.

## Archivos a tocar (probable)
- `server-pasarela-de-pagos` — template / service de purchase confirmation email
- Mapeo de shipping/extras desde orden o snapshot de entrega

## Hallazgo
OpenPay/MP crean **un `shipment` por producto**; el costo de envío solo va en el primero del grupo (`isFirstInGroup`). El email itera todos y, si `shippingCost === 0`, igual muestra la etiqueta → repeticiones.

## Fix
En `purchase-confirmation-email.service.ts`: agregar shipments por bloque (`storeId` + método + `addressId`), sumar costos, y en el template no listar filas de envío de paga con costo 0.

## Fuera de alcance
- Migrar creación de shipments a 1-por-grupo en OpenPay/MP (mejora aparte)
- UI de `/opciones-entrega`
