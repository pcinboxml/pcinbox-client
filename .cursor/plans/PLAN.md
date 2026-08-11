# Plan: Auto-login tras verificar email de registro

## Objetivo
Al confirmar el código OTP correctamente, crear la cuenta e iniciar sesión automáticamente.

## Archivos
- `pcinbox-server` — `confirmRegisterVerificationCode` / `ConfirmRegister`
- `pcinbox-client` — `VerifyRegisterEmailContent.tsx` (+ auth session)

## Pasos
1. Tras `users.create`, firmar JWT y devolver token + datos de usuario (como login).
2. En client: `setAuthSession` + `setHasToken(true)` y redirigir a `/principal`.
3. No tocar Google login.
