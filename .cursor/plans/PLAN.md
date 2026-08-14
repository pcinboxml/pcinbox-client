# Plan: no reusar entrega/pago al vaciar o reiniciar checkout

## Hecho
- Server `saveDraft`: `deliveryGroups: null` / `paymentMethod: null` resetean (ya no basta `{}`)
- Vaciar carrito (modal/ordenes via useCart) → `clearDraft` + progress local
- `startBuyNow` / nuevo checkout de carrito → reset entrega+pago
- `abandonBuyNow` sin stash → reset o `clearDraft`

## Deploy
Redesplegar client + server (QA).
