# Plan: Fix domicilio opciones-entrega — HECHO

## Causa
1. Prisma `postalCode` es String; create enviaba Int (`codePostal: 37408`).
2. Cola global de modales: con el form abierto, el error se encolaba y solo salía al cerrar "Registrar/Editar domicilio".

## Fix
- Server: `String(codePostal).trim()` en create/update; compare duplicados con `codePostal`.
- Client `RegisterDomicilio`: payload `codePostal` como string de 5 dígitos; `suppressErrorModal`; cerrar form y luego mostrar error/success (mismo patrón que el éxito).
