# Plan: z-index flotantes + anti-parpadeo sticky

## Hecho
- Barras sticky/checkout: `z-30` (hook + resumen floating)
- FabDock `z-70`, WhatsApp `z-71`, Androide `z-72` → quedan encima del container
- Anti-parpadeo: hysteresis + rAF en `useStickyCheckoutActions` (aplica a resumen, confirma-productos, opciones-entrega, órdenes)
- Resumen: spacer estable + absolute/fixed (sin static) ya aplicado antes

## Archivos
- `useStickyCheckoutActions.ts`
- `resumen.module.css`
- `fabDock.module.css`, `btnFloat.module.css`, `brnAndroide.module.css`
