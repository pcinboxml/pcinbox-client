# Plan: Misma validación Continuar → Generar cotización

## Objetivo
En `/opciones-entrega`, el botón **Generar cotización** debe aplicar las mismas validaciones que **Continuar** (método por grupo, seguro PE/Estafeta, domicilio, etc.) antes de armar el PDF.

## Archivos
- Extraer validación compartida (util o función en page/hook)
- `useDeliveryOptionsQuote.tsx` y/o `page.tsx` — reutilizar antes de generar

## Pasos
1. Identificar checks del onClick de Continuar.
2. Extraer a función reutilizable que abra modales vía setDataModal.
3. Llamarla desde Continuar y desde Generar cotización.

## Estado
Hecho: Continuar y Generar cotización comparten `validateDeliveryOptionsBeforeProceed` (método, seguro, domicilio). Cotización además exige costo de envío personalizado calculado.
