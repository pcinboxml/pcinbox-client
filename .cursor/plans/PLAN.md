# Plan: Alert términos en /resumen

## Objetivo
Si el usuario intenta confirmar sin marcar “Acepto términos…”, mostrar un alert en la misma page; en móvil, hacer scroll automático hasta ese aviso.

## Archivos
- `src/app/resumen/page.tsx`
- `src/app/resumen/resumen.module.css` (si hace falta estilo del alert)

## Pasos
1. Estado para mostrar el alert de términos
2. En click de confirmar: si no aceptó, mostrar alert (y no proceder)
3. Scroll al checkbox/alert en móvil
4. Limpiar el alert al marcar el checkbox

## Fuera de alcance
- Cambios en el flujo de orden más allá de esta validación
