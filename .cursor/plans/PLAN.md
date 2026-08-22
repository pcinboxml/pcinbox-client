# Plan: Íconos en menú Mi Cuenta (desktop)

## Objetivo
Que las opciones del dropdown “Mi Cuenta” muestren íconos al lado, como en el drawer/sidebar móvil.

## Archivos
- `src/app/utils/accountNavIcons.tsx` (mapa path → ícono)
- `src/app/components/navbar/navbar.tsx`
- `src/app/components/navbar/navbar.css`
- `src/app/components/navbarMobile/NavbarMobile.tsx` (vista account, misma fuente)

## Pasos
1. Definir ícono por path (perfil, lock, cart, bag, build, history).
2. Renderizar ícono + span en desktop; hover subrayado en el texto.
3. Reutilizar en drawer móvil “Mi Cuenta”.

## Fuera de alcance
SidebarMiCuenta de páginas, rediseño, commits.
