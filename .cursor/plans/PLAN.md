# Plan: “mostrar más” en características (detailsProduct)

## Objetivo
En `/detailsProduct/[idProduct]`, no listar todas las características de golpe: mostrar un bloque inicial y un botón con sombra para ir revelando más por partes hasta mostrar todas.

## Archivos
- Componente/sección de características en `detailsProduct/[idProduct]`
- CSS asociado (`detailsProduct.css` o módulo)

## Pasos
1. Localizar render de `caracteristicas`.
2. Mostrar N iniciales (p. ej. 6–8).
3. Botón “Ver más” con sombra; al click suma otro lote.
4. Cuando ya no queden, ocultar el botón (o “Ver menos” solo si aporta; preferir ocultar).

## Fuera de alcance
- Cambiar el formato/orden de características en BD.
- Aplicar el mismo patrón fuera de detailsProduct (salvo reutilizar el mismo componente).
