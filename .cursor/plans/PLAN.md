# Foto de perfil: cuelgue al eliminar y misma foto en Mi cuenta

## Objetivo
- Al confirmar “Eliminar”, el modal termina (éxito o error) y no deja el avatar ni la pantalla en spinner.
- La misma foto se ve en `/perfil`, en el menú “Mi cuenta” de desktop y en el drawer de tablet/móvil.

## Archivos
- `src/app/perfil/usePerfil.tsx` — borrado sin overlay bloqueante; no revivir la foto con un get viejo
- `src/app/hooks/useResolvedProfilePhotoUrl.ts` — una sola URL (ImageKit, caché o Google)
- `src/app/perfil/page.tsx` — usa esa URL
- `src/app/components/navbar/navbar.tsx` y `navbarMobile/NavbarMobile.tsx` — misma URL en “Mi cuenta” y drawer
- `src/app/components/navbarMobile/navbarResponsive.css` — avatar del drawer
- `src/app/components/imageWithFallback/ImgWithFallback.tsx` y `ImageWithFallback.tsx` — el spinner se apaga aunque el menú estuviera oculto

## Pasos
1. Quitar el overlay de pantalla completa al eliminar; el botón del modal es la carga, y `finally` siempre la apaga.
2. Invalidar fetches de foto al confirmar el borrado, y no restaurar una URL si el servidor ya no tiene foto y la caché se limpió.
3. Resolver la foto en un hook y usarlo en perfil, dropdown “Mi cuenta” y drawer.
4. Apagar el spinner cuando la imagen ya cargó o cuando el contenedor pasa de oculto a visible.

## Fuera de alcance
- Cambiar el API de borrado, el recorte al subir, y el menú lateral de enlaces de `/perfil`.
