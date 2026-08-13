# Plan: modal entrega solo en forma-de-pago / resumen

## Objetivo
El modal “Configuración de entrega requerida” no debe salir al agregar productos; solo al estar en `/forma-de-pago` o `/resumen`.

## Cambios
1. `postAddToCartCheckout.ts` — no abrir modal; solo sync snapshot si no hay warning
2. `useCheckoutGuard.ts` — `promptReconfig` solo si path es forma-de-pago o resumen
3. `useAddToCart.ts` — deja de pasar modal/router al post-add

## Fuera de alcance
- Cambiar copy del modal
- Opciones-entrega (ya no muestra ese modal)
