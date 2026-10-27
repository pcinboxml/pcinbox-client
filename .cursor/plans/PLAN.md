# Plan: el armado no acepta datos alterados

## Objetivo
Al cotizar o agregar al carrito, el precio, el stock y las reglas salen del catálogo del servidor. Lo que el usuario cambie en su navegador no se usa.

## Archivos
- src/app/arma-tu-pc-gamer/confirmBuilderSelection.ts
- src/app/arma-tu-pc-gamer/confirmBuilderSelection.test.ts
- src/app/api/arma-tu-pc-gamer/confirm/route.ts
- src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx
- src/app/arma-tu-pc-gamer/BuilderFinishModal.tsx

## Pasos
1. Confirmar en el servidor cada pieza por su identificador, con el precio y el stock del catálogo.
2. Rechazar la pieza si no cumple el nivel, el paso o la compatibilidad.
3. Usar solo esa respuesta para la cotización y el carrito, y corregir el avance al abrir la página.

## Fuera de alcance
- Cambiar el servicio de carrito que está fuera de este proyecto.
- El diseño de la página.
