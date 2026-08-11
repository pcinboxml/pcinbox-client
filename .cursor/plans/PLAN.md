# Plan: Reducir tamaño carruseles marcas/plataformas (móvil/tablet)

## Objetivo
Que los carruseles de marcas y plataformas de videojuegos se vean más compactos en móvil y tablet, sin romper desktop.

## Archivos a tocar
- `src/app/components/carouselMarcas/*`
- `src/app/components/carouselPlataformas/*`
- CSS/módulo del carousel principal si define alturas compartidas

## Pasos
1. Revisar tamaños actuales (altura del track, max-width/height de logos).
2. Bajar escala en breakpoints móvil/tablet.
3. Verificar que el banner central no se vea afectado.

## Fuera de alcance
- Cambiar contenido/orden de logos.
- Rediseñar el banner principal.
