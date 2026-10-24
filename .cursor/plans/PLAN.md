# Plan: el armado aguanta uso rudo

## Objetivo
Que las páginas de los tres niveles y el servidor del armado sigan respondiendo cuando mucha gente filtra, busca o pagina al mismo tiempo.

## Archivos
- src/app/arma-tu-pc-gamer/builderCatalog.ts
- src/app/arma-tu-pc-gamer/builderCatalogGuard.ts
- src/app/arma-tu-pc-gamer/builderCatalogGuard.test.ts
- src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx
- src/app/api/arma-tu-pc-gamer/route.ts

## Pasos
1. En la página, agrupar los cambios rápidos y reutilizar la última respuesta igual durante unos segundos.
2. Si el servidor está ocupado, dejar la lista que ya se ve y reintentar una vez.
3. En el servidor, guardar el resultado de cada consulta del catálogo vigente, calcular una sola vez las iguales y limitar cuántos recorridos completos ocurren a la vez.
4. Probar la cola, la caché y el tope por origen.

## Fuera de alcance
- Cambiar el proveedor del catálogo o poner un Redis.
- El diseño de la página y las reglas de compatibilidad.
