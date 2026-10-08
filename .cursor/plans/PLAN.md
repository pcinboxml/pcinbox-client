# Plan: empty prematuro → loading (app-wide)

## Hecho
- Catálogo: SearchCategory + Marca (`loadingData` inicial true)
- mis-compras: `loadingHistory` inicial true
- write-review / pay-end: params listos antes de empty
- SelectDomicilio: espera hidratar domicilios
- Checkout (confirma / entrega / pago / resumen): `useCheckoutContentReady` → skeleton
- detailsProduct: skeleton mientras `dataProduct === undefined`
- pc-gamer / workstation: ya corregidos antes

## Fuera de alcance
- Empty intencional post-carga (favoritos vacíos, sin stock, etc.)
