# Plan: búsqueda del armado con Aplicar filtros

## Objetivo
En Arma tu PC, escribir en la barra de búsqueda no consulta el catálogo hasta pulsar Aplicar filtros. Si se borra todo el texto y no hay otros filtros seleccionados ni aplicados, los resultados vuelven solos al listado completo.

## Archivos
- `src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx`
- `src/app/arma-tu-pc-gamer/[nivel]/pc-build.module.css`

## Pasos
1. Separar el texto escrito del texto ya aplicado al catálogo.
2. Aplicar la búsqueda solo con Aplicar filtros.
3. Si el texto queda vacío y no hay marca, orden, socket, memoria ni bodega, limpiar la búsqueda aplicada en ese momento.
4. En escritorio, mostrar Aplicar filtros junto a la barra solo cuando el texto aún no está aplicado.

## Fuera de alcance
- El encabezado, el carrito, la cotización y el aviso de Finalizar.
