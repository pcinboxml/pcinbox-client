<<<<<<< HEAD
# Plan: Enlace Términos servicio técnico en footer

## Objetivo
Agregar en el footer un enlace "Términos y condiciones de servicio técnico" con el contenido del Word `TERMINOS Y CONDICIONES PCINBOX-SERVICIO_TECNICO.docx`.

## Archivos a tocar
- `src/app/components/footer/Footer.tsx` — nuevo enlace legal
- `src/app/terminos_servicio_tecnico/page.tsx` — página nueva con el contenido del Word
- Reutilizar CSS de `terminos_y_condiciones/terminoscondiciones.css`
- `src/app/wrapper.tsx` — marcar la ruta como full-bleed (sin FAB), igual que las otras páginas legales

## Pasos
1. Extraer texto del `.docx` (precios/inventario, canales de venta, reservas de rechazo, opciones de pago).
2. Crear página `/terminos_servicio_tecnico` con el mismo patrón visual que términos de uso.
3. Añadir enlace en el bloque legal del footer.
4. Incluir la ruta en `isFullBleedRoute` del wrapper.

## Fuera de alcance
- Cambiar diseño general del footer
- Modificar términos de uso o aviso de privacidad existentes
- Commits/PRs
=======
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
>>>>>>> 790f6e8d3193bd69be9c66582ab75e164f2622f8
