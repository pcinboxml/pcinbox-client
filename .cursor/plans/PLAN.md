# Plan: Fix build auth/error

## Objetivo
Corregir `Module not found` en `src/app/auth/error/page.tsx` para que `npm run build:qa` compile.

## Pasos
1. Ubicar si existe `ErrorClientComponent` o el path correcto
2. Corregir import o restaurar el archivo faltante
3. Verificar que no haya otros imports rotos relacionados

## Fuera de alcance
Cambios de UX del error de auth.
