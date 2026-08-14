# Plan: modernizar cards historial reservas

## Objetivo
Cards más claras y modernas: labels explícitos, fecha MX (no “Mar 21 de Jul”), y look distinto por estatus.

## Archivos
- `src/app/reservas/historial/page.tsx`
- `src/app/reservas/historial/historial-reservas.module.css`

## Pasos
1. Rediseñar card: header por status, grid de campos con label/value, descripción y acciones
2. Fecha `es-MX` compacta (p.ej. 21/07/2026) + hora
3. Variantes visuales: pending / in_process / completed / cancelled

## Fuera de alcance
- Cambios de paginado/API
