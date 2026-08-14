# Plan: reminder teléfono multi-dispositivo

## Hecho
- Columna `users.phonePromptDismissedAt`
- `getPhone` → `reminderDue` + `reminderAvailableAt`
- `POST /user/dismissPhonePrompt` al “Ahora no”
- `updatePhone` limpia el dismiss
- Client ya no usa localStorage para el snooze

## Deploy
Aplicar migración SQL / `prisma migrate` en la BD y reiniciar server.
