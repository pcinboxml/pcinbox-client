# Plan: Redirigir a verify-email al cerrar modal post-envío de código

## Objetivo
Tras enviar el código de verificación en registro, si el usuario cierra el modal (Cancelar, X o click fuera), igual redirigir a `/register/verify-email`.

## Archivos a tocar
- Flujo de `/register` (modal de confirmación / éxito de envío)
- Posible hook `useRegister` o componente del modal

## Pasos
1. Ubicar dónde se envía el código y qué hace el modal al cerrar. ✅ `useRegister.tsx`
2. En onClose / Cancelar / overlay: si el código ya se envió, navegar a verify-email. ✅
3. No romper el flujo "Continuar" explícito si ya redirige. ✅ mismo handler

## Fuera de alcance
- Cambiar plantilla Resend o backend OTP.
