# Plan: Auditoría dark theme a nivel app — CERRADO

## Objetivo
Pages, modales, alertas y chrome compartido legibles en tema oscuro.

## Hecho
### P0
- OpenPay/MP success/pending/failed/notFound (CSS + Tailwind dark)
- Sticky checkout (`useStickyCheckoutActions`)
- checkoutProductCard unavailable + bordes
- modal.css address/radio/cancel

### P1
- GoogleReviews, DdrIncompatibility, cancelledCompra
- footer, navbar, emptyState, notFound, mis-pedidos, forgotpassword
- productInstallments + ProductReviews + rating summary + detailsProduct hover
- legal (aviso/términos), reviews, perfil borders, historial costPill
- Table borders, Cart placeholder, cropper cancel hover
- Domicilio cancel hovers + globals hover/gradient remaps

### Intencional sin cambio
- Barcodes / logos carrier en blanco
- Lógica de pasarelas (solo estilos)

## Fuera de alcance
- Deploy / PM2
- Rediseño light
