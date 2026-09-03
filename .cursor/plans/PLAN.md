# Plan: Fecha de entrega solo si hay estatus de entrega

## Estado
Implementado.

## Regla
- `statusChangedAt` solo se guarda con `entregado` | `disponible` | `cancelado`.
- En `procesando` / `enviado` la fecha queda `NULL`.
- UI `/detalles-pedido` solo muestra Fecha de entrega si el estatus es de entrega; si no → Pendiente.

## Ops
Correr en QA/PROD: `scripts/clear-premature-statusChangedAt.sql`
