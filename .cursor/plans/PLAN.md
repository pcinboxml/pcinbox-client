# Plan: logos de tipo de pago en /resumen

## Objetivo
Mostrar las imágenes de Mercado Pago y OpenPay en el resumen de compra en lugar de texto plano, con tamaño acotado y layout responsivo.

## Archivos a tocar
- `src/app/resumen/ResumenPaymentMethod.tsx` (nuevo)
- `src/app/resumen/page.tsx`
- `src/app/resumen/resumen.module.css`

## Pasos
1. Crear componente que renderice logo (`/mercadopago.jpg`, `/openpay.png`) o texto para otros métodos.
2. Reemplazar `{paymentMethodLabel}` en la fila "Tipo de pago".
3. Añadir estilos responsivos para el logo en `.summaryRow`.

## Fuera de alcance
- Cambios en `/forma-de-pago` u otras páginas.
- Nuevos assets o logos para métodos distintos de MP/OpenPay.
