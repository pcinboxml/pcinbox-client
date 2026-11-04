# Plan: aviso "Se borró el progreso" que se note en cualquier tema

## Objetivo
El aviso de deshacer queda fijo bajo el header, por encima de filtros y del androide, y se lee de un vistazo en claro, Cyberpunk, Halloween, morado y azul.

## Archivos
- `src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx`
- `src/app/arma-tu-pc-gamer/[nivel]/pc-build.module.css`

## Pasos
1. Portal a `document.body`, fijo bajo el header, `z-index` 10500.
2. Fondo sólido `--app-brand`, texto `--app-brand-ink`, botón invertido y barra de tiempo en tinta.
3. En pantallas angostas el texto y el botón se apilan a ancho completo.
4. Verificar en el navegador (Halloween y claro, escritorio y teléfono) y dejar el borrador de entrada vacío.

## Fuera de alcance
- Cambiar el tiempo de deshacer ni la lógica de restaurar.
- Otros avisos del armador.
