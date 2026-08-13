# Plan: acotar scroll focus en opciones-entrega

## Objetivo
El auto-scroll/highlight no debe alterar el flujo normal ni la restauración de scroll.

## Ajuste
- Highlight + scroll forzado **solo** si hay `checkout_delivery_focus_keys` (modal / alerta → opciones).
- Sin esas keys: comportamiento previo (restore/top, sin parpadeo forzado de todos los bloques).
- `endScrollRestoration` solo en ese camino de focus.

## Fuera de alcance
- Cambiar lógica de reconfiguración / modal
