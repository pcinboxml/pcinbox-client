# Bloque digital separado en opciones-entrega + admin licencias

## Objetivo
1. Licencias software en bloque propio (`${storeId}-${providerId}-digital`) con `shipping_method: digital` y shipment separado.
2. Admin: mostrar panel enviar licencia cuando `licenseType` o `shipping_method === digital`.

## Archivos
- Client: `checkoutValidation.ts`, `opciones-entrega/page.tsx`, `useOpcionesEntrega.tsx`, `checkoutSanitize.ts`
- Server: `checkout.controller.ts`
- Pasarela: `order-shipment.service.ts`, `shippingCalculation.service.ts`, `paymentValidation.ts`
- Admin: `DataProducts.tsx`
