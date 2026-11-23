# Retirar página / opción Carrito (`/ordenes`)

## Hecho
- Quitado “Carrito” de `accountNavLinks` / iconos.
- `/ordenes` → redirect a `/principal` + `requestOpenCart`.
- Limpiados handlers sidebar/navbar, bootstrap y Cypress.
- Eliminados `ordenes.module.css` y `useOrdenes.tsx`.
