# Plan: scroll instantáneo al paginar

## Objetivo
Al cambiar de página, el catálogo se queda a la vista en el mismo instante del clic. El scroll no debe caer al pie de la página y luego subir al producto.

## Archivos
- `src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx`

## Pasos
1. Mover el scroll al catálogo en el clic, antes de que la lista se encoja.
2. Mantener la altura de la rejilla mientras carga la página nueva.
3. Desactivar el anclaje de scroll del contenedor en el armado para que el pie no recupere la vista.
4. Reafirmar la posición antes de pintar, al empezar y al terminar la carga.

## Fuera de alcance
- El diseño del encabezado, la búsqueda y el aviso de Finalizar.
