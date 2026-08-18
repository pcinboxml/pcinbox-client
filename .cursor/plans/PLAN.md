# Plan: Stock insuficiente se queda en /resumen

## Objetivo
Si en `/resumen` hay error de stock (sucursal/producto/proveedor), no redirigir a `/confirma-productos`. El usuario ya puede cambiar sucursal en esa pantalla.

## Archivos
- `utils/openStockShortageModal.tsx` — helper: en resumen/confirma no navegar
- `services/useService.tsx` — interceptor HTTP
- `services/pasarela-de-pagos/usePasarelaDePagos.tsx` — interceptor de pagos

## Pasos
1. Si la ruta actual es `/resumen` o `/confirma-productos`, el modal solo cierra (botón Entendido).
2. En el resto de rutas, “Revisar productos” sigue yendo a `/confirma-productos`.

## Fuera de alcance
Cambiar el parseo del mensaje de stock o el flujo de entrega/pago.
