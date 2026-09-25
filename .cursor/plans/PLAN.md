# Plan: Keep-together PDF en /opciones-entrega

## Objetivo
Que las cotizaciones PDF desde `/opciones-entrega` (con data de envío) no muestren bloques mochos.

## Hallazgo
`/opciones-entrega` usa el **mismo** `CotizacionPDF` vía `useDeliveryOptionsQuote` + `deliveryBreakdown`. No hay plantilla aparte.

## Cambio
Reforzado en `Cotizacion.tsx` la sección de envío:
- Título "Opciones de entrega": `wrap={false}` + `minPresenceAhead={160}`
- Cada card de entrega: `wrap={false}` + `minPresenceAhead={140}`
- Subbloques internos (header, método, costos, domicilio): `wrap={false}`

Productos, totales, notas y leyendas ya estaban protegidos del cambio anterior (valen para ambos flujos).

## Fuera de alcance
- UI de opciones-entrega
- Backend de envíos
