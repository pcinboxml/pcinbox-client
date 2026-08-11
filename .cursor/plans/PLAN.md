# Plan: Verificación de email en registro

## Hecho
### pcinbox-server
- Tabla `register_email_codes` (schema + SQL migración)
- `POST /user/register` → envía OTP (no crea cuenta)
- `POST /user/register/resend-code` (máx 3 reenvíos, cooldown 60s)
- `POST /user/register/confirm` → valida código y crea cuenta + welcome
- Plantilla Resend: `verification-code` (CODE, NAME, EMAIL, EXPIRES_MINUTES)

### pcinbox-client
- `/register` → Continuar → modal → `/register/verify-email`
- Página verificar código + reenviar
- Guest routes incluyen `/register/*`

## Deploy prod/QA
1. Correr SQL `prisma/migrations/20260810_register_email_codes/migration.sql`
2. `prisma generate` + redeploy server
3. Usar plantilla Resend `verification-code`
4. Redeploy client

## Límites
- Código 6 dígitos, TTL 15 min
- Máx 5 intentos de verificación por código
- Máx 3 reenvíos + 1 inicial / 24h; cooldown 60s
