# Plan: Validación inline en toda la app

## Objetivo
Las validaciones de formulario no abren otro modal: leyenda en el campo y scroll al primer error, como en domicilio.

## Hecho
Helper `src/app/utils/formFieldValidation.tsx` y aplicación en:

- Perfil (envío + facturación)
- Formulario de factura (modal)
- Registro, verificar correo, recuperar/cambiar contraseña
- Login (navbar, móvil, sesión expirada)
- Reseñas, reservas (alta y reprogramar), eliminar cuenta, teléfono WhatsApp

## Fuera de alcance (se mantiene modal)
Éxito, error de servidor, confirmaciones, checkout de stock/domicilio faltante, sesión requerida y domicilio duplicado.
