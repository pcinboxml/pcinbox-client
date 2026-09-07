# Plan: Domicilio en PDF para recoger en sucursal

## Objetivo
Cuando el método sea **Recoger en sucursal (PCinBOX-León)**, el PDF debe mostrar el domicilio de la sucursal correspondiente.

## Archivos
- `deliveryQuoteBreakdown.ts` — incluir addressLabel para sucursal
- `Cotizacion.tsx` — mostrar domicilio también en sucursal (sin costo/seguro)
- Ubicar dirección fija de PCinBOX-León en el código existente

## Fuera de alcance
- Cambiar flujo de checkout / validaciones
