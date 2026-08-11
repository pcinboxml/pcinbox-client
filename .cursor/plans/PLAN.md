# Plan: Respetar scroll por page (recarga + navegación)

## Objetivo
Que cada page conserve su posición de scroll al recargar y al navegar entre páginas (ir y volver), sin saltos raros ni “fondo” por valores inválidos.

## Contrato UX
- Si la page ya tenía scroll guardado → restaurarlo al volver o recargar
- Si es la primera visita (sin guardado) → arriba
- Clave por ruta **incluyendo query** (`/result-search-category?categoryId=…`)
- Si lo guardado ya no es alcanzable → arriba (nunca forzar fondo)

## Archivos
- `src/app/services/useScrollRestauration.tsx`
- Verificar que `wrapper` esté bajo `Suspense` (por `useSearchParams`)

## Pasos
1. Clave de storage = pathname + search ✅
2. Restaurar siempre que haya valor válido (recarga + volver a la page) ✅
3. Guardar al salir, al scrollear y en pagehide ✅
4. Si no alcanza lo guardado → arriba (nunca forzar fondo) ✅
