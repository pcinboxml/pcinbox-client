# Plan: Ladas en domicilio (perfil)

## Objetivo
En agregar/editar domicilio del perfil: select de ladas (como opciones-entrega), default `+52`, input solo 10 dígitos.

## Hecho
- `ProfileAddressForm.tsx`: `getLadaAndNum`, select ladas, validación 10 dígitos
- `perfil.module.css`: estilos grupo teléfono
- `RegisterDomicilio.tsx`: `slice(0, 10)` al escribir (alineado)

## Fuera de alcance
- Billing
