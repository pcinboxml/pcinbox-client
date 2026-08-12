# Plan: modales teléfono sin pisarse — DONE

## Regla
Nunca cerrar ni reemplazar un modal abierto.
- Si hay modal → el prompt de teléfono **espera**
- `required` (checkout) queda en cola y se abre al idle (`flushPendingPhonePrompt`)
- Reminder solo intenta cuando `!dataModal.isOpen`
