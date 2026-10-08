# Plan: empty vs loading en PC Gamers / Workstation

## Objetivo
No mostrar “sin contenido” mientras carga; skeleton en carga; empty solo si terminó y no hay items.

## Hecho
1. `useProducts` expone `loading`.
2. `pc-gamer` y `workstation`: skeleton `grid` mientras carga; EmptyState solo si `!loading && !hasAnyProducts`.
3. `CatalogPageSkeleton` con `variant="grid"`.

## Fuera de alcance
- Filtros, paginación o API.
