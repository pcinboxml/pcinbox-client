# Plan: Mejorar UI “Opciones de entrega” en PDF

## Objetivo
Hacer más legible y atractiva la sección de entrega en `CotizacionPDF` (método, costo, seguro, domicilio, logos), sin cambiar la lógica de negocio.

## Archivos
- `src/app/components/UI/Cotizacion/Cotizacion.tsx`
- `src/app/components/UI/Cotizacion/styles.ts`

## Pasos
1. Reorganizar cada bloque: header con logo + método, filas de meta más claras.
2. Estilos: cards por grupo, tipografía/jerarquía, chips de costo.
3. Mantener reglas (sucursal sin datos de envío; PE/Estafeta/personalizado con detalle).

## Estado
Hecho: cada grupo en “Opciones de entrega” es una card con header (bodega + logo), chip de método, filas label/valor para costos y bloque de domicilio.
