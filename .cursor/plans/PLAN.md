# Plan: Scroll de modales por dispositivo

## Objetivo
Móvil/tablet: scroll vertical en el cuerpo solo si no cabe. Desktop: el panel crece con el contenido y no scrollea salvo que ni así entre en la ventana.

## Causa
`max-height: min(720px, 100%)` recorta formularios en escritorio y obliga a scroll aunque haya espacio.

## Pasos
1. En `< 1024px` mantener fill + scroll si hace falta
2. En `≥ 1024px` quitar el tope de 720px; `max-height: 100%` del overlay
3. `overflow-y: auto` se queda como red de seguridad

## Fuera de alcance
Cambiar copy o lógica de negocio.
