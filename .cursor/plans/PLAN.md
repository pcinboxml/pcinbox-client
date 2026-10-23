# Plan: la compatibilidad no lee el SKU

## Objetivo
El armado de los tres niveles decide la compatibilidad con nombre, descripción y características. El SKU puede ser un código inventado, así que no confirma socket, DDR, radiador, largo ni watts.

## Archivos
- entryLevelRules.ts, midLevelRules.ts, proLevelRules.ts
- builderFit.ts, builderCatalogQuery.ts, builderSteps.ts, radiatorFit.ts
- componentCompatibility.ts (el aviso de DDR al elegir la pieza)
- Pruebas de entrada, ajuste y radiador

## Pasos
1. Quitar el SKU de los textos que comparan la pieza nueva con las ya elegidas.
2. Quitar el SKU del aviso de DDR que se muestra al elegir.
3. Dejar el SKU en la tarjeta del producto y en la búsqueda.
4. Cubrir con pruebas que un SKU con socket, modelo o medida no haga pasar la pieza.

## Fuera de alcance
- El diseño de la página y el carrito.
- Buscar productos por clave.
