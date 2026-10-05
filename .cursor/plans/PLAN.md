# Plan: Enviar PDF de cotización por WhatsApp

## Objetivo
Tras generar la cotización con teléfono capturado, compartir el PDF adjunto (no solo texto en `wa.me`).

## Archivos
- `src/app/utils/quoteWhatsApp.ts` — Web Share con `File` PDF + fallback `wa.me`
- `src/app/confirma-productos/useConfirmaProductos.tsx`
- `src/app/hooks/useDeliveryOptionsQuote.tsx`

## Pasos
1. Función `shareQuotePdfViaWhatsApp`: intenta `navigator.share({ files: [pdf] })`; si no hay soporte o falla, abre `wa.me` con el número.
2. En ambos flujos de cotización: llamar esa función con `quote.blob` tras guardar/descargar.
3. Mensajes de éxito según modo (`shared` / `wa_me` / cancelado).

## Fuera de alcance
- Envío silencioso sin UI de WhatsApp (requiere WhatsApp Cloud API / Business; no hay integración en el server).
- Prefijar el contacto exacto cuando se usa Web Share (el SO pide elegir destino).
