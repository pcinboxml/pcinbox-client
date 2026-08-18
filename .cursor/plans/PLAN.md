# Plan: Overlay al cambiar sucursal

## Objetivo
En `/confirma-productos`, al cambiar la sucursal de un producto (select), mostrar carga y bloquear la pantalla hasta que termine.

## Archivos
- `useConfirmaProductos.tsx` — estado `changingSucursal` + begin/end
- `gridConfirmaProductos.tsx` — overlay en API + deshabilitar select/qty/eliminar
- `ConfirmaProductCards.tsx` + `CheckoutProductCard.tsx` — igual en móvil
- `page.tsx` + CSS — overlay de pantalla completa

## Pasos
1. Estado y ref en el hook; no overlay en buy-now (cambio local instantáneo).
2. Envolver `POST /cart/changeSucursal` + `refreshCartFromServer` con begin/end.
3. Overlay fijo con spinner y texto “Cambiando sucursal…”.
4. Deshabilitar select, cantidad, eliminar y botones del footer mientras dura.

## Fuera de alcance
Cambiar reglas de stock, filtros de sucursal o el API `/cart/changeSucursal`.
