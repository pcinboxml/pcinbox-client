# Plan: Persistir paginado perfil + UX

## Hecho
- Query params `addrPage` / `billPage` en `/perfil` (sobreviven F5, back/forward).
- Hydrate desde URL antes del primer fetch; `router.replace` sin scroll jump.
- Corrección si la página pedida no existe (safePage del server).
- UX: “Página X de Y”, scroll suave a la sección al cambiar página, `scroll-margin-top`.
