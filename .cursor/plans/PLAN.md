# Plan: carga notoria en todos los tamaños

## Objetivo
En arma-tu-pc-gamer/[nivel], el aviso “Cargando catálogo...” ocupa el área de productos y se ve claro en celular, tablet y escritorio al recargar, filtrar, paginar o cambiar de pieza.

## Archivos
- src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx
- src/app/arma-tu-pc-gamer/[nivel]/pc-build.module.css

## Pasos
1. El panel de carga llena una parte grande de la pantalla, con ícono y texto grandes, en cualquier ancho.
2. Al empezar a cargar, la página se mueve hasta ese panel, dejando libre el encabezado y la barra fija de filtros.
3. El texto “Sin contenido disponible” sigue apareciendo solo cuando la consulta ya terminó sin productos.

## Fuera de alcance
- Cambiar los filtros, el paginado o el API del armador.
