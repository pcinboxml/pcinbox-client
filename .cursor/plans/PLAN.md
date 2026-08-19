# Plan: 500 en PC Gamer / Workstation

## Objetivo
Que `/pc-gamer` y `/workstation` dejen de devolver 500. El error de Prisma (`Failed to convert rust String into napi string`) suele ser un campo de `products` con UTF-8 inválido.

## Archivos
- `server-proveedores/src/controllers/products.controller.ts` — `getAllProduct`
- Client: `pc-gamer` / `workstation` (solo si hay query extra)

## Pasos
1. Ver el `findMany` (select/include) y qué campos pueden traer basura.
2. Aislar o sanitizar el campo problemático (p. ej. `caracteristicas`, `description`) para que el listado no falle entero.
3. No cambiar el catálogo completo ni el sync de proveedores salvo lo mínimo.

## Fuera de alcance
Limpiar toda la BD a mano; otras páginas de búsqueda salvo que usen el mismo endpoint.
