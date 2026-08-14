# Plan: aplicar anti doble-request

## Hecho
- `useCheckoutDraft.saveDraft` + Continuar (confirma / entrega / pago) con spinner
- `useResumen` creatingOrderRef + `resumen` validatingPhoneRef
- Cart remove, vaciar, quitar favorito, Modal isConfirming
- Auth: register, login, forgot, change password
- Perfil / remove account / eliminar domicilio / formFactura
- ConfirmaProductCards qty/sucursal + remove product ref
- `useAddToCart` Set in-flight

## Pendiente menor (opcional)
- write-review, reservas, OpenPay Failed, historial cancel (medios de menor tráfico)
- Unificar interceptor vs catch a nivel useService (cambio más amplio)

## Fuera de alcance
- Server-side rate limit
