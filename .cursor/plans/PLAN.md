# Plan: la app instalada se adapta a cualquier pantalla

## Objetivo
Que PCInbox, abierta como acceso directo, use el ancho real del dispositivo y no quede contenido bajo la barra del sistema ni se corte el aviso de instalar.

## Archivos
- `src/app/layout.tsx` — el viewport usa el ancho del dispositivo y respeta la zona segura
- `src/app/wrapper.tsx` — el encabezado y los lados respetan muesca y barra de inicio
- `src/app/components/pwa/PwaInstall.tsx` y `pwaInstall.module.css` — el aviso parte en varias líneas en pantallas angostas

## Pasos
1. Activar la zona segura del sistema y dejar que el encabezado la ocupe.
2. Hacer que el aviso de instalar se acomode en teléfono, tableta y escritorio.
3. Revisar inicio y una categoría en anchos de teléfono, tableta y escritorio.

## Fuera de alcance
- No se rediseña el catálogo ni el checkout: ya tienen sus propios cortes de pantalla.
- No se bloquea la rotación ni el zoom.
