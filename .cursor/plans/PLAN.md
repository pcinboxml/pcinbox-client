# Plan: Encriptar teléfono capturado

## Hecho
- AES-256-GCM en `quotePhoneCrypto.service.ts`
- DB: `capturedPhone` VARCHAR(255) para ciphertext
- Create: cifra al guardar; admin list: descifra para mostrar
- Clave: `COTIZACIONES_PHONE_ENCRYPTION_KEY` o derivada de `KEY_JWT`
- Legacy plaintext `+NN …` sigue legible si existiera
