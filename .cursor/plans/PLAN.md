# Plan: Flecha compacta más chica en móvil/tablet

## Objetivo
En vista cuadricular, el botón de la flecha no debe verse más grande que las estrellas en celular/tablet.

## Causa
`@media (max-width: 639px) .trigger { 32px }` pisa `.triggerCompact`.

## Fix
Excluir compact del agrande móvil; reducir tamaño compacto (~18px) alineado a estrellas small.
