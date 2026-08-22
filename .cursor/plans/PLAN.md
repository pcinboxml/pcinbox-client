# Plan: Reducir ícono calendario en date inputs

## Objetivo
Que el ícono nativo del calendario se vea proporcional en móvil/tablet/desktop.

## Causa
CSS de `::-webkit-calendar-picker-indicator` con ancho/alto grandes (área táctil).

## Archivos
- `historial-de-compras.module.css`
- `historial-reservas.module.css` / DateFilterInput styles
- Cualquier otro `calendar-picker-indicator`

## Fuera de alcance
Cambiar el componente DateFilterInput de comportamiento (showPicker).
