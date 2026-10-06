# Plan: los grupos de entrega del servidor coinciden con el carrito

## Objetivo
Al eliminar productos de una bodega o proveedor, el borrador guardado no debe conservar esos grupos. Así el servidor deja de responder "Los grupos de entrega no coinciden con el checkout". Si el producto vuelve a esa bodega, el método sigue en la pestaña y se vuelve a escribir.

## Archivos a tocar
- `src/app/hooks/useDeliveryReconfiguration.ts` — al guardar, mandar solo grupos del carrito vigente. Si sobran claves, borrar el mapa y reescribir las vigentes. El stash de la pestaña no se manda al servidor.
- `src/app/opciones-entrega/page.tsx` — al continuar, reemplazar el mapa de entrega con los grupos que se están configurando, no fusionar claves viejas.

## Pasos
1. Recordar en el stash el método de cada grupo antes de tocar el servidor.
2. Calcular los grupos que cubren los productos actuales y guardar solo esos. Si el borrador trae claves de más, `deliveryGroups: null` y después el mapa vigente.
3. En opciones de entrega, el continuar hace el mismo reemplazo.
4. No incluir en ese guardado métodos de bodegas que ya no están en el carrito.

## Fuera de alcance
- Cambiar el texto del backend ni las reglas de cuándo un grupo nuevo exige reconfigurar.
- Confirmar una orden de pago.
