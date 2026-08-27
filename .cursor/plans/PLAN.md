# Plan: menos espacio vacío en BranchSelector (móvil/tablet)

## Objetivo
Quitar el exceso de espacio en blanco del modal BranchSelector en móvil y tablet, sin afectar desktop ni otros modales.

## Archivos
- `BranchSelector` (componente + CSS)
- Posible wrapper del modal global (solo si BranchSelector fuerza altura)

## Pasos
1. Localizar min-height / height fija del contenido BranchSelector o del modal cuando es BranchSelector.
2. Ajustar solo en media queries ≤ tablet (p. ej. max-width 1024).
3. Verificar que desktop y otros modals no cambian.

## Fuera de alcance
- Cambios globales al sistema de modales.
- Lógica de stock/carrito.
