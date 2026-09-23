# Plan: fix TS style en WarrantySheetPdf

## Objetivo
Corregir el error de build TypeScript en `WarrantySheetPdf.tsx` (`colStyle: object | object[]` no asignable a `Style` de `@react-pdf/renderer`).

## Archivos
- `pcinbox_admin/src/app/punto-de-venta/warranty/WarrantySheetPdf.tsx`

## Pasos
1. Tipar `colStyle` / estilos de celda con `Style` de `@react-pdf/renderer`.
2. Verificar que compile.

## Fuera de alcance
- Cambios de layout/PDF; solo tipado.
