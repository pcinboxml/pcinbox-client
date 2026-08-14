# Plan: botón flotante robot móvil/tablet

## Objetivo
Hacer más pequeño el botón flotante del robot en móvil y tablet, sin tapar contenido importante y manteniendo buena usabilidad.

## Archivos
- `src/app/components/UI/BtnAndroide/brnAndroide.module.css`
- `src/app/globals.css` (vars FAB + padding inferior)

## Pasos
1. Reducir robot: tablet ~48×58, móvil ~42×50 (antes 60×72)
2. Compactar tooltip y gap del dock
3. Ajustar `--fab-size` / offsets / padding-bottom para que el contenido no quede tapado

## Fuera de alcance
- Cambiar comportamiento del chat/robot
- Rediseño desktop (≥1200px)
