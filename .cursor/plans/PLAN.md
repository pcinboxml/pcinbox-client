# Plan: Loader colgado en carrito desktop

## Objetivo
Al clic en el modal del carrito (desktop), el efecto de carga no debe quedarse.

## Causa
Overlay del GlobalLoader (z 999999) tapa el carrito; si la ruta no cambia (ya estás en confirma) o el Link se desmonta, el bump no se consume.

## Cambio
- Quitar overlay bloqueante; solo barra superior
- Si `onRouterLink` va a la ruta actual, cancelar loader
- “Ver carrito completo”: no encender loader antes del fetch; resetear spinner
