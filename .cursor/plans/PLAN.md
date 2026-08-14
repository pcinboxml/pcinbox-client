# Plan: carga favoritos add/remove

## Antes (saturaba)
Cada add/remove devolvía **toda** la lista de favoritos con productos + reviews.

## Ahora
- Server: responde solo el favorito tocado (add) o `productId` (remove) + `totalFavorites`
- Client: parchea lista local; no reemplaza con listado full
- Lock anti doble-click por `productId`

## Reiniciar
pcinbox-server
