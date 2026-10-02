# Precios cotización desde PDF Keywords

## Hecho
- Client embebe `pcinbox-lines-v1|id:qty:price;…` en Keywords del PDF
- Server lee Keywords al importar POS → `quoteUnitPrice`
- `linesJson` solo productId/qty/storeId (sin precios en DB)

## Nota
Cotizaciones viejas sin Keywords de líneas → banner “sin precios”; regenerar.
