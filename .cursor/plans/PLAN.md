# Plan: Fix tipos socketConfig

## Objetivo
Corregir `ManagerOptions` no exportado por conflicto `@types/socket.io-client@1` vs `socket.io-client@4`.

## Hecho
- Tipos locales en `pcinbox-client` y `pcinbox_admin` `socketConfig.ts`.
