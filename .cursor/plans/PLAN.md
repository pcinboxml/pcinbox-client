# Plan: los flotantes no tapan Atrás, Continuar ni Agregar domicilio

## Objetivo
En tablet y móvil, WhatsApp y el robot dejan libre la columna derecha de las barras de checkout y del botón Agregar domicilio.

## Archivos
- `src/app/globals.css` — ancho libre a la derecha (`--fab-clearance`)
- `src/app/hooks/useStickyCheckoutActions.ts` — la barra de Atrás/Continuar usa esa clase
- `src/app/forma-de-pago/page.tsx` — la misma fila, aunque no es sticky
- `src/app/resumen/resumen.module.css` — su padding no pisa el hueco
- `src/app/opciones-entrega/opciones-entrega.module.css` — Agregar domicilio se corre a la izquierda

## Pasos
1. Reservar a la derecha el ancho del robot, su letrero y WhatsApp.
2. Aplicarlo a las barras de checkout y al botón de domicilio.
3. En escritorio (desde 1200px) no se mueve nada: ahí cada flotante está en una esquina.

## Fuera de alcance
- No se quitan los flotantes ni se cambia a dónde abre WhatsApp.
