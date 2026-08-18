# Plan: Ocultar acciones del encabezado en tablas

## Objetivo
En todas las tablas (DataGrid), no mostrar al hover la flecha de orden ni el menú de tres puntos.

## Archivos
- `src/app/components/table/Table.tsx` (único DataGrid compartido)

## Pasos
1. Desactivar menú y sort del DataGrid.
2. Ocultar iconos del header por CSS por si el hover aún los pinta.

## Fuera de alcance
Cambiar paginación, columnas o datos de las tablas.
