# Plan: endurecer enfriamiento contra gabinete

## Objetivo
La medida del radiador se reconoce aunque el proveedor cambie acentos, espacios, guiones o la unidad, y se compara con el gabinete solo cuando ambos la declaran.

## Archivos
- `src/app/arma-tu-pc-gamer/radiatorFit.ts`
- `src/app/arma-tu-pc-gamer/builderFit.ts`
- `src/app/arma-tu-pc-gamer/entryLevelRules.ts`

## Pasos
1. Leer nombre, claves, descripción y cada característica (nombre y valor).
2. Aceptar 120/240/280/360 y el resto de medidas escritas como mm, milímetros, cm, 2x120 o listas.
3. En un gabinete, ignorar los milímetros que son de ventiladores. En un líquido, el tamaño es el del radiador, no el del ventilador.
4. En PC de entrada, el líquido sigue limitado a 120 y 240 mm cuando esa medida sí está escrita.
5. Si falta la medida en alguno de los dos, no inventarla y no bloquear.

## Fuera de alcance
- Medir fotos del gabinete.
- Listas de componentes para intermedia y profesional.
- Cambiar la validación de largo de la tarjeta de video.
