# Plan: Marcas vacías en sidebar móvil (Memorias RAM)

## Causa
En ≤1199, `.marcaList` tenía `max-height` + `overflow: auto` dentro del aside flex; eso puede colapsar la lista a altura 0. Bodegas no (`.branchFilterList` con overflow visible). Desktop sí (max-height: none).

## Fix
Móvil: `.marcaList { max-height: none; overflow: visible }` — scroll en el aside.
