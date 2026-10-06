# Plan: Quitar Apple en mantenimiento + navbar opaco

## Objetivo
1. Eliminar la opción de marca "Apple" en `/reservas/mantenimiento`.
2. Quitar transparencia del navbar (desktop y mobile) para que no se vea contenido detrás.

## Archivos
- `src/app/reservas/mantenimiento/**` (opciones de marca / select)
- `src/app/components/navbar/navbar.css`
- `src/app/components/navbarMobile/navbarResponsive.css`

## Fuera de alcance
- Otras marcas o lógica de reservas
- Temas light (salvo que el fix de opacidad afecte ambos)
