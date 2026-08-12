# Plan: cola global de modales

## Objetivo
Un solo `dataModal` visible; los demás opens esperan en cola (FIFO).
No se pisan entre sí. Sesión expirada/login pueden interrumpir (crítico).

## Diseño
- `modalQueue.ts`: enqueue / dequeue / resolveModalUpdate
- `setDataModal` en context usa la cola
- Al cerrar → saca el siguiente
- Crítico (`session-expired`) reemplaza el actual y reencola el desplazado al frente
- Updates al modal actual (mismo title/source) se aplican sin encolar
- Unificar pending WhatsApp en esta cola (`phonePromptModal` → `setDataModal`)
- `preventClose` entra al frente de la cola
- Reminder solo dispara con idle + cola vacía

## Archivos
- `src/app/utils/modalQueue.ts` (nuevo; reemplaza `modalGuard.ts`)
- `src/app/utils/phonePromptModal.ts`
- `src/app/services/globalContext.tsx`
- `src/app/hooks/useMissingPhoneReminder.tsx`

## Fuera de alcance
- Múltiples modales visibles a la vez (portales distintos)
- Reescribir cada caller
