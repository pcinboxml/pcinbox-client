# Plan: Ensamble en cotización de opciones-entrega

## Objetivo
Replicar en `/opciones-entrega` el input de contraseña de ensamble (misma regla que confirma-productos): email assembly + build completa → password → `includeAssemblyService` en el PDF.

## Archivos
- `useDeliveryOptionsQuote.tsx` — needsAssemblyPassword, resolve, PDF flag
- `opciones-entrega/page.tsx` — mostrar `AssemblyPasswordInput` si aplica
- Reutilizar componente/input de confirma si es exportable, o duplicar mínimo

## Estado
Hecho: input contraseña ensamble en opciones-entrega (misma regla que confirma). Util compartido `assemblyQuote.ts` + componente `AssemblyPasswordInput`.
