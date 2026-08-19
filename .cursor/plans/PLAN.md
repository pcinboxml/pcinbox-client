# Plan: Correo licencia HTML + entregado en admin

## Objetivo
1. Al enviar licencia por correo, marcar `shipStatus: entregado` y reflejarlo en admin (modal + grid).
2. Reemplazar plantilla Resend `license-client` por HTML inline con imagen, UPC, SKU y descripción.

## Archivos
- `pcinbox-server/src/services/resend.service.ts` — HTML inline en `sendLicenseKeyEmail`
- `pcinbox-server/src/controllers/sales/sales.controller.ts` — pasar UPC/SKU/descripción/cantidad
- `pcinbox_admin`: `DataProducts.tsx`, `gridDashboard.tsx` — sync `rowsVentas` al enviar licencia

## Pasos
1. Reescribir `sendLicenseKeyEmail` con `resend.emails.send({ html })`.
2. Ampliar select de producto en `sendLicenseKeyEmailAdmin`.
3. Propagar callback `onSaleLicenseDelivered` para actualizar `rowsVentas`.

## Fuera de alcance
- Envío automático de licencia al pagar (solo admin manual por ahora).
- Cambios en plantillas Resend existentes.
