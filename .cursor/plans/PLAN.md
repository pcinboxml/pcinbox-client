# Plan: /resumen no debe reevaluar entrega con el carrito anterior

## Objetivo
Tras eliminar un producto en `/resumen`, recalcular draft, snapshot, warnings y resumen con el carrito ya actualizado. Si la entrega de lo que queda sigue válida, Confirmar orden no debe quedar bloqueado ni mostrar grupos de envío huérfanos.

## Archivos a tocar
- `src/app/hooks/useDeliveryReconfiguration.ts` — `refresh` acepta el carrito nuevo y no se queda con una evaluación vieja si llega otra mientras hay una en curso.
- `src/app/utils/checkoutValidation.ts` — quitar claves de entrega que ya no corresponden a productos activos.
- `src/app/resumen/useResumen.tsx` — pasar el carrito resultante de eliminar (y de cambiar bodega) a la reevaluación y al summary.
- `src/app/hooks/useCheckoutDraft.ts` — ignorar una respuesta de summary que corresponde a un carrito anterior.
- `src/app/resumen/page.tsx` — no pintar grupos de envío que ya no están en el carrito visible.
- `src/app/hooks/useCheckoutLiveSync.ts` — reevaluar con los productos que ya tiene el evento, no con el ref atrasado.

## Pasos
1. Helper para conservar solo claves de entrega que cubren productos actuales.
2. `refresh(products?)` encola la última lista y, antes de guardar draft o snapshot, abandona el trabajo si ya hay un carrito más nuevo.
3. Con esa lista, evaluar y pintar solo grupos que cubren productos actuales. Guardar el método elegido en un stash de la pestaña y no borrarlo al cambiar de bodega: si el producto regresa, se reescribe en el draft. Snapshot solo con esos productos si ya no hay warning.
4. En eliminar / cambiar bodega, llamar `refresh` y `fetchSummary` con el arreglo que devolvió el carrito.
5. Si un summary anterior responde después, no pisar el summary del carrito nuevo.
6. En el panel de resumen, filtrar destinos de entrega contra `productsToShow`.
7. Una sola cola de evaluación para todas las instancias del hook (página, resumen, alerta, sync). La que termina publica el aviso a todas, y Confirmar queda deshabilitado mientras el borrado sigue en curso.

## Fuera de alcance
- Cambiar reglas de cuándo un bloque nuevo exige reconfigurar entrega.
- Flujo de vaciar carrito, comprar ahora distinto al abandono ya existente, ni el backend de cotización.
