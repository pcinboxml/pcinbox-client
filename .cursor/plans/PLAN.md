# Plan: Leyendas de validación más visibles

## Objetivo
Que el usuario identifique de inmediato el campo inválido y sepa qué corregir: leyenda con icono/fondo y borde marcado.

## Archivos
- `src/app/globals.css` — estilos globales `.app-field-error` y `.app-field-invalid`
- `src/app/utils/formFieldValidation.tsx` — leyenda con icono
- `RegisterDomicilio.tsx` — usar el helper compartido
- Perfil / teléfono — alinear bordes y leyendas

## Fuera de alcance
Cambiar textos de negocio ni volver a modales de validación.
