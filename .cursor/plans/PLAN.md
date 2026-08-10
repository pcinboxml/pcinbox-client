# Fix: 404 en `/sales/cancelOrder`

## Causa
Al reforzar cancelaciones, el server llamaba a pasarela `/orders/cancelOrder`, pero esa ruta **no estaba montada** en `server-pasarela-de-pagos` → 404 upstream reenviado al client.

## Fix
1. Montar `app.use("/api/v1/orders", routesOrders)` en pasarela.
2. Evitar reenviar 404 de pasarela como 404 de sales (usar 502).

## Acción
Reiniciar `server-pasarela-de-pagos` (y pcinbox-server si aplica).
