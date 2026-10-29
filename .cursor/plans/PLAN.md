# Plan: incompatibilidad en todo el nivel y precio menor al resetear

## Objetivo
En cada nivel, un producto de cualquier categoría se revisa contra las piezas ya elegidas. Si no combina, no aparece y tampoco se puede elegir. Resetear filtros deja el orden en menor precio.

## Archivos
- src/app/arma-tu-pc-gamer/entryLevelRules.ts
- src/app/arma-tu-pc-gamer/midLevelRules.ts
- src/app/arma-tu-pc-gamer/proLevelRules.ts
- src/app/arma-tu-pc-gamer/builderFit.ts
- src/app/arma-tu-pc-gamer/builderCatalogQuery.ts
- src/app/arma-tu-pc-gamer/builderCatalog.ts
- src/app/api/arma-tu-pc-gamer/route.ts
- src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx
- src/app/arma-tu-pc-gamer/builderCatalogQuery.test.ts

## Pasos
1. Si el chipset dice la plataforma, esa manda aunque el texto mencione otro socket.
2. La lista de procesador y tarjeta madre esconde la marca contraria (Intel o AMD) según la pieza ya elegida.
3. Sin orden y el reset ordenan de menor a mayor precio. Se quita la opción Sin orden.

## Fuera de alcance
- Inventar watts, largo o radiador que el producto no declara.
- Quitar Mayor precio como opción del usuario.
