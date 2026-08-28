# Ajuste UX: BranchSelector + login al carrito

## Objetivo
- Abrir BranchSelector siempre (con o sin sesión) desde Agregar / Comprar Ahora.
- Al click en el botón de carrito/compra sin sesión: mostrar login **al instante** (reemplazar BranchSelector), no al cerrarlo.

## Archivos
- `src/app/utils/branchSelectorModal.tsx` — quitar gate de auth al abrir selector
- Mantener `replaceCurrent` en `useAddToCart` + `gridBranchSelector` (ya hecho)
- Mantener descarte de auth encolado al cerrar selector (red de seguridad)

## Fuera de alcance
- Cambiar checkout invitado
