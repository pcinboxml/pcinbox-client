# Plan: Todos los domicilios + un solo modal sin cobertura

## Objetivo
En Envío Personalizado, listar **todos** los domicilios del usuario. Si eligen uno sin cobertura → **un solo** aviso (sin filtrar la lista).

## Archivos
- `SelectDomicilio.tsx` — quitar filtro por ciudad
- Mantener: `suppressErrorModal` + un modal en cálculo de zona; sin el modal duplicado de auto-clean

## Fuera de alcance
- Cambiar reglas de cobertura en servidor
