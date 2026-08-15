# Plan: Un solo modal sin cobertura (Envío Personalizado)

## Objetivo
En `/opciones-entrega`, al elegir un domicilio sin cobertura para Envío Personalizado, mostrar **un solo** aviso claro (no dos modales seguidos).

## Archivos (probable)
- Flujo de opciones-entrega / validación de zona envioLeon
- Handlers al seleccionar/editar domicilio

## Hecho
1. SelectDomicilio recibe `selectedOption={value}` (no stale) → filtra ciudades de Envío Personalizado.
2. `calculateZoneShipping` con `suppressErrorModal` (ya no sale el Error del interceptor).
3. Quitado el segundo modal “Domicilio no válido” del auto-clean.
4. Si la zona falla: **un solo** aviso “Sin cobertura” con la ciudad.

## Fuera de alcance
- Cambiar reglas de cobertura en servidor
