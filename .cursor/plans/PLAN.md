# Plan: Fix eliminar billing trabado

## Objetivo
Al confirmar “Eliminar datos fiscales” el modal no debe quedarse en loading infinito.

## Causa
La cola global (`resolveModalUpdate`) solo hace patch si el **título** coincide. El éxito (“Correcto”) se encolaba y el modal de confirmación seguía con `confirmLoading` / `preventClose`. El borrado sí corría (lista vacía al fondo).

## Fix
Usar `replaceCurrent: true` en éxito/error de archive billing **y** address en `SavedProfileLists.tsx`.

## Fuera de alcance
- Refactor general de la cola de modales.
