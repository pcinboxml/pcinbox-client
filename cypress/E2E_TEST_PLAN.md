# Plan E2E — pcinbox-client (Cypress)

## Alcance

Cobertura de las **33 rutas** de la app, flujos de negocio críticos y regresiones recientes (checkout multiproveedor, envío por guía TechSmart, Estafete/PE, sesión expirada).

## Stack bajo prueba

| Servicio | URL default | Rol |
|----------|-------------|-----|
| pcinbox-client | `http://localhost:3000` | UI |
| pcinbox-server | `http://localhost:8000/api/v1` | Auth, carrito, checkout draft, ventas |
| server-proveedores | `http://localhost:8001/api/v1` | Catálogo, búsqueda |
| server-pasarela-de-pagos | `http://localhost:8009/api/v1` | Pago MP/OpenPay, cotización |

## Matriz de rutas

| Ruta | Pantalla | Spec |
|------|----------|------|
| `/`, `/principal` | Home / catálogo | `01-public-navigation.cy.js` |
| `/pc-gamer`, `/workstation` | Landings | `01-public-navigation.cy.js` |
| `/result-search-category` | Búsqueda / categoría | `03-catalog-search.cy.js` |
| `/detailsProduct/[id]`, `/product/[id]` | Detalle producto | `03-catalog-search.cy.js` |
| `/register` | Registro | `02-auth.cy.js` |
| `/forgotpassword` | Recuperar contraseña | `02-auth.cy.js` |
| Navbar login | Login (dropdown) | `02-auth.cy.js` |
| `/favorites` | Favoritos | `04-cart-favorites.cy.js` |
| `/ordenes` | Carrito cuenta | `04-cart-favorites.cy.js` |
| `/confirma-productos` | Checkout paso 0 | `05-checkout-flow.cy.js` |
| `/opciones-entrega` | Checkout paso 1 | `05-checkout-flow.cy.js` |
| `/forma-de-pago` | Checkout paso 2 | `05-checkout-flow.cy.js` |
| `/resumen` | Checkout paso 3 | `05-checkout-flow.cy.js` |
| `/estatusMP` | Retorno Mercado Pago | `10-payment-returns.cy.js` |
| `/estatusPay` | Retorno OpenPay | `10-payment-returns.cy.js` |
| `/pay-end` | Pago offline / barcode | `10-payment-returns.cy.js` |
| `/perfil` | Perfil | `06-account-profile.cy.js` |
| `/configUser` | Config usuario | `06-account-profile.cy.js` |
| `/cambiar-contrasena` | Cambiar contraseña | `06-account-profile.cy.js` |
| `/historial-de-compras` | Historial + filtros | `07-orders-history.cy.js` |
| `/mis-compras` | Timeline compras | `07-orders-history.cy.js` |
| `/mis-pedidos` | Tabla pedidos | `07-orders-history.cy.js` |
| `/detalles-pedido/[id]` | Detalle pedido | `07-orders-history.cy.js` |
| `/review`, `/write-review` | Reseñas | `03-catalog-search.cy.js` |
| `/reservas/mantenimiento` | Reservar servicio | `08-reservas.cy.js` |
| `/reservas/mantenimiento/[id]` | Detalle / reagendar | `08-reservas.cy.js` |
| `/reservas/historial` | Historial reservas | `08-reservas.cy.js` |
| `/terminos_y_condiciones`, `/aviso_privacidad` | Legal | `09-legal-static.cy.js` |
| `/api/auth/error` | Error OAuth | `02-auth.cy.js` |

## Flujos de negocio prioritarios

### P0 — Críticos
1. **Guest browse** — home → categoría → detalle (sin crash)
2. **Login / logout** — navbar + sesión localStorage
3. **Checkout guard** — deep-link `/resumen` redirige si falta paso anterior
4. **Checkout sucursal** — confirmar → entrega sucursal → MP → resumen (API stub o real)
5. **Carrito requiere sesión** — invitado ve modal al agregar
6. **Envío Estafeta inválido** — warning / auto-switch PE (regresión)

### P1 — Importantes
7. Registro con validación de campos
8. Favoritos (auth)
9. Historial filtros + detalle pedido
10. Cambio contraseña (auth guard)
11. Reservas mantenimiento (auth)
12. Retornos de pago MP/OpenPay (mock API)

### P2 — Complementarios
13. Forgot password form
14. Páginas legales
15. PC Gamer / Workstation landings
16. Multi-proveedor → `DeliveryReconfigAlert`

## Formularios cubiertos

| Formulario | Campos clave | Spec |
|------------|--------------|------|
| Login navbar | email, password | `02-auth` |
| Register | name, lastname, phone, email, password, confirmPassword | `02-auth` |
| Forgot password | email | `02-auth` |
| Cambiar contraseña | current, new, confirm | `06-account` |
| Domicilio | street, CP, city, state, phones | `05-checkout`, `06-account` |
| Opciones entrega | radio envío, seguro si/no | `05-checkout` |
| Forma de pago | Mercado Pago / OpenPay | `05-checkout` |
| Factura | RFC, razón social | `05-checkout` (resumen) |
| Reservas | fecha, horario, contacto | `08-reservas` |

## Modales cubiertos

| Modal | Trigger | Spec |
|-------|---------|------|
| Login en navbar | Ingresar | `02-auth` |
| Sesión requerida | Add to cart guest | `04-cart` |
| Vaciar carrito | confirma-productos | `05-checkout` |
| DeliveryReconfigAlert | carrito multi-grupo | `05-checkout` |
| Seleccionar domicilio | envío a domicilio | `05-checkout` |
| Logout confirm | Cerrar sesión | `02-auth` |
| Cancelar compra | historial | `07-orders` |

## Tablas / listas

| UI | Página | Spec |
|----|--------|------|
| DataGrid checkout | confirma-productos, resumen | `05-checkout` |
| DataGrid pedidos | mis-pedidos | `07-orders` |
| Cards historial | historial-de-compras | `07-orders` |
| Grid favoritos | favorites | `04-cart` |
| Grid catálogo | result-search-category | `03-catalog` |

## Ejecución

```bash
# Instalar (una vez)
npm install --save-dev cypress

# Modo interactivo
npm run cypress:open

# Headless (CI)
npm run cypress:run

# Con backend real
CYPRESS_TEST_EMAIL=usuario@test.com CYPRESS_TEST_PASSWORD=secret npm run cypress:run
```

## Variables de entorno Cypress

| Variable | Descripción |
|----------|-------------|
| `CYPRESS_BASE_URL` | URL del cliente (default `http://localhost:3000`) |
| `CYPRESS_API_URL` | API principal |
| `CYPRESS_API_PROVEEDOR_URL` | API proveedores |
| `CYPRESS_API_PAGOS_URL` | API pagos |
| `CYPRESS_TEST_EMAIL` | Usuario E2E (login real) |
| `CYPRESS_TEST_PASSWORD` | Contraseña E2E |

## Estrategia de datos

- **Smoke / CI sin backend:** specs `01`, `02` (UI), `09` usan solo navegación; `03`–`08` usan `cy.intercept` + fixtures.
- **Integración:** specs con tag `@integration` llaman `cy.loginViaApi()` y APIs reales.
- **Pagos:** interceptar `preferencePago` / `generateLinkOpenPay`; no completar gateway real en CI.

## Archivos de spec

| Archivo | Descripción |
|---------|-------------|
| `01-public-navigation.cy.js` | Home, landings, footer, navbar |
| `02-auth.cy.js` | Login, register, forgot, guards |
| `03-catalog-search.cy.js` | Búsqueda, categoría, detalle |
| `04-cart-favorites.cy.js` | Carrito, favoritos, sesión |
| `05-checkout-flow.cy.js` | 4 pasos checkout + guards |
| `06-account-profile.cy.js` | Perfil, contraseña, config |
| `07-orders-history.cy.js` | Historial, pedidos, detalle |
| `08-reservas.cy.js` | Mantenimiento + historial |
| `09-legal-static.cy.js` | Términos, aviso privacidad |
| `10-payment-returns.cy.js` | estatusMP, estatusPay, pay-end |

## Selectores `data-cy` (estables)

| data-cy | Ubicación |
|---------|-----------|
| `nav-account-toggle` | Navbar — Ingresar / Mi cuenta |
| `login-form`, `login-email`, `login-password`, `login-submit`, `login-register` | Login navbar |
| `login-forgot-password` | Link recuperar contraseña |
| `register-submit`, `register-google` | `/register` |
| `forgot-password-email`, `forgot-password-submit` | `/forgotpassword` |
| `cart-checkout`, `cart-continue-shopping` | Modal carrito |
| `checkout-next-step` | `/confirma-productos` |
| `checkout-empty-cart` | Vaciar carrito |
| `checkout-back` | Atrás en checkout |
| `checkout-delivery-continue` | `/opciones-entrega` |
| `checkout-payment-continue` | `/forma-de-pago` |
| `payment-method-mercadopago`, `payment-method-openpay` | Forma de pago |
| `checkout-confirm-purchase` | `/resumen` |
| `checkout-invoice-checkbox` | Factura en resumen |
| `delivery-reconfig-alert`, `delivery-reconfig-action` | Alerta reconfig entrega |

Referencia en código: `cypress/support/selectors.js`

## Mejoras recomendadas (fuera de scope inicial)

- Pipeline CI: levantar stack docker + seed usuario E2E
- Visual regression (opcional) en checkout timeline
