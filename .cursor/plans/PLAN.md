# Plan: Rating popover — no cerrar al ir al panel

## Objetivo
Al abrir el desglose de opiniones con mouse, poder mover el cursor hacia el panel sin que se cierre.

## Hecho
- Popover sin backdrop que intercepte el puntero (`pointer-events: none`)
- Hover con delay de cierre (~280ms) cancelado al entrar al panel
- Puente CSS entre flecha y panel
- Click/tap “pinnea” el panel; clic fuera / Escape cierra

## Fuera de alcance
Cambiar layouts de listados o detailsProduct.
