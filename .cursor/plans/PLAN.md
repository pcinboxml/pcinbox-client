# Plan: leyenda de cargador en reservas

## Objetivo
Mostrar una leyenda destacada en `/reservas/mantenimiento` solo cuando el usuario elige Laptop: "Es importante llevar tu cargador para cualquier servicio solicitado".

## Archivos
- `src/app/reservas/mantenimiento/page.tsx`
- `src/app/reservas/mantenimiento/mantenimiento.module.css`

## Pasos
1. Renderizar un aviso destacado debajo del selector Laptop / PC Escritorio cuando `deviceType === "laptop"`.
2. Callout con tokens de cada tema (claro, inverso, cyberpunk, naranja, morada, azul). Al aparecer entra con un movimiento corto y el pulso del recuadro se repite de forma continua.

## Fuera de alcance
- No cambia validación, envío ni WhatsApp.
- No aparece en PC de escritorio ni en historial / detalle de cita.
