# Plan: reglas de PC Gamer intermedia

## Objetivo
El catálogo de PC Gamer intermedia solo ofrece las piezas del documento: procesadores, chipsets, tarjetas de video, gabinetes de mid tower a full tower, fuentes de 750 a 1000 W y el enfriamiento indicado. El socket y la memoria siguen la plataforma, igual que en entrada.

## Archivos
- `src/app/arma-tu-pc-gamer/midLevelRules.ts`
- `src/app/arma-tu-pc-gamer/midLevelRules.test.ts`
- `src/app/arma-tu-pc-gamer/builderCatalogQuery.ts`
- `src/app/arma-tu-pc-gamer/builderCatalog.ts`
- `src/app/arma-tu-pc-gamer/builderFit.ts`
- `src/app/arma-tu-pc-gamer/[nivel]/PcBuilder.tsx`

## Pasos
1. Lista de procesadores AMD, Intel y Core Ultra, sin ampliar modelos que el documento no trae.
2. Tarjetas madre por chipset y socket: AM4, AM5, LGA1700 y LGA1851.
3. Video, fuente, líquido de 240 a 360 mm, torre desde 120 mm y gabinete de mid a full tower. Un micro ATX, mini torre o líquido de 120 mm no entra.
4. Encajar el filtro en el catálogo y en el aviso al elegir una pieza.
5. Probar los modelos permitidos y los que quedan fuera.

## Fuera de alcance
- Cambiar la lista de PC de entrada.
- Definir la PC profesional.
- Filtrar ventiladores, SSD, almacenamiento extra o licencia: el documento los deja abiertos.
- Inventar una certificación 80 Plus que el documento no pide.
