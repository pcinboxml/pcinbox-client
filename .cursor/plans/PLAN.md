# Plan: Cancelación completa (credenciales + status orden + client)

## Respuesta clave
- **No**: la cancelación no debe depender de que el reembolso OpenPay/MP funcione.
- Antes, en cancel client/admin “directa”, si fallaba el refund **no** se marcaba la orden. Ya corregido: se cancela igual y el refund queda pendiente.

## Hecho
1. `executeOrderCancellation` / `executeAdminOrderCancellation`: marcar orden cancelada aunque falle el reembolso.
2. `pcinbox-server` refuerza `order.status=cancelled` + sales/shipments + guarda `cancelReason`.
3. Admin `getAllSales`: `statusPay` prioriza `order.status` cancelled/refunded; expone `cancelReason`.
4. Client historial: captura razón → cancela + intenta reembolso; muestra aviso si refund pendiente.

## Operativo
Reiniciar pasarela, pcinbox-server y proveedores (`prisma generate` si el engine está bloqueado).
