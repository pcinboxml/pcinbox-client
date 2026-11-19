# Plan: Fix Socket.IO 400 en pcinbox_admin

## Objetivo
Eliminar `transport=polling` 400 en Network de admin (mismo problema que client con PM2 cluster).

## Archivos
- Buscar `io(` / socket.io-client en `pcinbox_admin`
- Aplicar `transports: ["websocket"], upgrade: false`

## Hecho
- `pcinbox_admin`: `getSocketClientOptions()` + uso en `global.hook.tsx`

## Fuera de alcance
- Cambios en server (ya con Redis Adapter en proveedores)
