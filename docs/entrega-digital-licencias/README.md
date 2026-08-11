# Entrega digital de licencias (Windows / Office / Antivirus)

Documento de especificación e implementación del flujo de compra para licencias de software en PCInbox.

## Objetivo

Mantener el mismo flujo de compra (catálogo → carrito → pago), pero adaptar la **entrega** cuando el producto es una licencia digital:

- No pedir envío físico ni domicilio.
- Informar que la clave se entrega por medios digitales (correo).
- Costo de envío: **$0**.

## Regla de negocio

| Caso | Comportamiento |
|------|----------------|
| Producto con `licenseType` (`windows` \| `antivirus` \| `office`) | Se considera **licencia digital**. |
| **Todos** los productos del grupo de entrega son licencias | Método obligatorio: `digital` (sin domicilio, $0). |
| Grupo **mixto** (licencia + hardware) | Se mantiene envío/sucursal del hardware; aviso de que la licencia va por correo. |
| Grupo **solo físico** | Comportamiento actual, sin cambios. |

## Experiencia del cliente

1. **Catálogo SOFTWARE** — igual (elige Windows / Office / Antivirus).
2. **Carrito / Confirmar productos** — igual.
3. **Opciones de entrega**
   - Solo licencias → ve **Entrega digital** (sin sucursal / envío / paquetería).
   - Mensaje: la clave se enviará al correo de la cuenta tras el pago.
4. **Forma de pago** — igual.
5. **Resumen / pago** — envío $0 para grupos digitales.
6. **Después del pago (operación)** — el equipo asigna/envía la clave y marca entregado.

> La automatización de claves (bóveda + correo automático) queda para **fase 2**.

## Cambios por repositorio

### `pcinbox-client`

- Utilidad: `src/app/utils/digitalLicense.ts`
  - `isDigitalLicenseProduct`
  - `isDigitalOnlyGroup`
  - `DIGITAL_SHIPPING_METHOD = "digital"`
- `opciones-entrega/page.tsx`
  - Auto-selección del método `digital`
  - UI de entrega digital
  - Aviso en carritos mixtos
  - No pide domicilio si el grupo es solo licencias
- Etiquetas en resumen/detalle: **Entrega digital**
- `checkoutPurchase.ts`: no mostrar línea de envío si solo hay `sucursal` / `digital`

### `pcinbox-server`

- Prisma `products.licenseType` (`VarChar(20)`)
- Cart: propaga `licenseType` en la respuesta
- Checkout: propaga `licenseType` en productos cargados
- Cálculo de costos: `shipping_method = "digital"` → $0

### `server-pasarela-de-pagos`

- Prisma `products.licenseType`
- Validación / cotización: acepta método `digital` ($0, sin dirección)
- Elegibilidad: grupo solo-licencias → solo `digital` disponible

### `pcinbox_admin`

- Dashboard → productos de la orden:
  - Badge **Licencia digital**
  - Tipo de entrega: “Entrega digital (clave por correo)”
  - Correo del cliente (`dataUser.email`) con recordatorio de enviar la clave
  - Botón **Enviar clave por correo** → formulario (correo, claves, instrucciones)
  - Tras enviar: marca estado **Clave enviada** (`enviado`)
- Historial client:
  - Historial de compras: “Entrega digital · clave al correo …”
  - Detalle de pedido: sección Entrega digital con el correo de la cuenta

### `pcinbox-server` (correo)

- `POST /api/v1/sales/admin/sendLicenseKey` (admin + Bearer)
- Body: `{ idOrder, idShipment, toEmail, productName, licenseKeys[], instructions?, customerName? }`
- Envía HTML por Resend con pedido, producto, clave(s) e instrucciones

### `server-proveedores`

- Sin cambio obligatorio en esta fase (el alta de licencias ya existe).
- Fase 2 sugerida: inventario de claves y envío automático post-pago.

## Qué no entra en esta fase

- Bóveda / inventario de claves de activación.
- Envío automático de la clave por correo.
- Portal del cliente para ver claves de pedidos anteriores.

En fase 1, la operación puede entregar la clave **manualmente** tras confirmar el pago.

## Criterios de aceptación

- [ ] Carrito solo con licencia(s): no pide domicilio; método digital; envío $0; puede pagar.
- [ ] Carrito solo físico: flujo idéntico al actual.
- [ ] Carrito mixto (RAM + Windows): pide entrega del hardware; muestra aviso de entrega digital para la licencia.
- [ ] Resumen / detalle muestran **Entrega digital** cuando aplica.

## Cómo activar en local

1. Detener `pcinbox-server` y `server-pasarela-de-pagos`.
2. En cada repo:

```bash
npx prisma generate
```

3. Volver a levantar los servicios y el client.

> `licenseType` ya existe en BD (migración de licencias en `server-proveedores`). Solo hace falta regenerar el client de Prisma en server y pasarela.

## Riesgos y notas

- Depende de que `licenseType` viaje: **BD → cart → checkout**.
- Hasta fase 2, el SLA de entrega de clave es operativo (humano), no automático.
- Hoy cualquier producto con `licenseType` entra al flujo digital. Si en el futuro se venden OEM/caja física, habría que distinguir por modalidad.

## Archivos clave

| Archivo | Rol |
|---------|-----|
| `pcinbox-client/src/app/utils/digitalLicense.ts` | Detección de licencia digital |
| `pcinbox-client/src/app/opciones-entrega/page.tsx` | UI y auto-selección |
| `pcinbox-server/src/services/shipping/shippingCalculation.service.ts` | Costo $0 para `digital` |
| `pcinbox-server/src/controllers/cart/cart.controller.ts` | Expone `licenseType` |
| `server-pasarela-de-pagos/src/services/shipping-eligibility.service.ts` | Elegibilidad del método |
| `server-pasarela-de-pagos/src/services/paymentValidation.ts` | Cotización / validación |
