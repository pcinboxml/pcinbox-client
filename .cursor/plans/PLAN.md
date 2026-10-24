# Plan: el SKU solo en la búsqueda

## Objetivo
Confirmar que la compatibilidad no lee el SKU y que la barra de búsqueda sí lo sigue encontrando.

## Archivos
- builderCatalogQuery.ts
- builderCatalogQuery.test.ts

## Pasos
1. Los filtros de socket, DDR y marca de procesador, y las opciones de esos filtros, ignoran el SKU.
2. La búsqueda sigue usando el texto completo, SKU incluido.
3. Una prueba cubre los dos casos.

## Fuera de alcance
- Quitar el SKU de la ficha del producto.
- La búsqueda del resto de la tienda.
