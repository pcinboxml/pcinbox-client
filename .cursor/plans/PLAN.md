# Plan: Completar fixes auditoría (sí todo)



## Objetivo

Cerrar críticos/altos y medios pendientes de la auditoría de rutas user-facing.



## Completado

1. Auth `/login` redirect, `/auth/error`, Google `authGoogle`

2. Perfil/historial/favorites: guards + load address/billing

3. Confirma/resumen keys con `storeId`

4. `/ordenes` `enterCartCheckout` + empty sync

5. Cart doble fetch qty/remove

6. Password toggle; sidebar + navbar ocultan cambiar contraseña (Google)

7. Select vacío → CTA Agregar; Register auto-selecciona domicilio nuevo

8. Historial modal ubicación (título/acciones/AGD)

9. Toasts add-to-cart reactivados

10. Modal sesión expirada: scroll + form login en checkout

11. `/mis-compras` con `useAuthGuard`



## Fuera de alcance

- Rediseño

- API divergence confirma vs cart (`changeQuantity`)

- Pasarela / otro repo

