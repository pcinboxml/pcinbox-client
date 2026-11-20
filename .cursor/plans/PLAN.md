# Quitar Omitir junto al buscador (desktop)

## Objetivo
En desktop de Arma tu PC gamer, quitar el botón **Omitir** que aparece al lado del buscador del catálogo (toolbar).

## Archivos
- `src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx`
- `src/app/arma-tu-pc-gamer/[nivel]/pc-build.module.css` (limpiar `.omitDesktop` si queda huérfano)

## Pasos
1. Eliminar el botón con `styles.omitDesktop` en el `toolbarHead` del catálogo.
2. Quitar estilos `.omitDesktop` asociados si ya no se usan.
3. Dejar intactos Omitir del timeline / mobile.

## Fuera de alcance
- Lógica de `skipStep` / categorías omitidas.
- Cambios en mobile o chips del timeline.
