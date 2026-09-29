# Cotización: teléfono de cuenta en PDF

## Objetivo
Si se genera cotización **sin** capturar nombre/teléfono en el modal, el PDF usa datos de la cuenta (nombre + correo) y también debe incluir **`users.phone`** cuando exista.

## Archivos
- `pcinbox-client/.../useConfirmaProductos.tsx` — `resolvePdfClientIdentity`
- `pcinbox-client/.../useDeliveryOptionsQuote.tsx` — mismo helper
- Verificar de dónde leer el teléfono en cliente (localStorage / JWT / API)

## Fuera de alcance
- Columnas nuevas; modal UX.
