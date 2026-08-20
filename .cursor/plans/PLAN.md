# Plan: Modernizar estados de envío (historial de compras)

## Objetivo
Que los estados de envío en Mis compras dejen de ser texto plano (“En preparación”) y se vean como badges modernos (color + ícono), fáciles de escanear.

## Archivos
- `src/app/historial-de-compras/page.tsx` — render del status
- `src/app/historial-de-compras/historial-de-compras.module.css` — estilos de badge
- Posible helper compartido si el label/status ya vive en utils

## Pasos
1. Revisar statuses actuales y clases existentes.
2. Badge por estado: preparando / en camino / entregado / disponible / cancelado.
3. Mantener labels; no rediseñar la card completa.

## Fuera de alcance
Detalle de pedido, commits, admin.
