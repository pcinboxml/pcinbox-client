# Plan: banners sin socket + banners de los 3 niveles de PC + rediseño de /settings

## Objetivo
- Ningún banner (carrusel principal, categorías y niveles de PC) se actualiza por socket.
- El admin puede reemplazar los banners de los 3 niveles de PC (entrada, intermedia, profesional).
- La página `/settings` del admin se reorganiza y se ve más atractiva.

## Cómo se ve el banner nuevo sin socket
- Al subir un banner, `server-proveedores` guarda su versión (el `fileId` de ImageKit) en Redis,
  con respaldo en memoria, y purga la caché de la URL estable en ImageKit.
- `GET /api/v1/banners/versions` (público) devuelve `{ "principal:1": "...", "categoria:LAPTOPS": "...", "nivel:entrada": "..." }`.
- Si el servidor arranca sin versiones, lee una vez las carpetas del carrusel y de los niveles en ImageKit.
- La tienda consulta ese endpoint al cargar la página (con caché de 60 s) y agrega `?v=<versión>` a cada URL.
  El banner nuevo se ve en la siguiente carga o recarga.

## Archivos
### server-proveedores
- `src/services/banners.service.ts` (nuevo): versiones, hidratación desde ImageKit y purga.
- `src/controllers/banners.controller.ts`: quitar `processFrontEndData`, guardar versión y agregar `updatePcLevelBanner` y `getBannerVersions`.
- `src/routes/banners.route.ts`: `GET /banners/versions` y `POST /updatePcLevelBanner`.

### pcinbox-client
- `src/app/lib/bannerVersions.ts` (nuevo): fetch con caché, claves y URL de niveles.
- `src/app/hooks/useBannerVersions.ts` (nuevo).
- `src/app/principal/PrincipalComponent.tsx`: quitar el socket `updateBanners` y usar las versiones.
- `src/app/components/carousel/Carousel.tsx`: espacio reservado mientras llega la versión.
- `src/app/result-search-category/SearchCategoryContent.tsx`, `src/app/marca/[marcaName]/MarcaContent.tsx` y `useResultSearchCategory.tsx`: quitar el socket `updateCategoryBanner` y usar las versiones.
- `src/app/arma-tu-pc-gamer/GamerQuiz.tsx`, `LandingImage.tsx` y `[nivel]/PcBuilder.tsx`: imagen del nivel desde ImageKit si existe; si no, la local.

### pcinbox_admin
- `src/app/settings/page.tsx`, `settings.module.css` y `useSettings.tsx`: rediseño con pestañas
  (Carrusel principal, Categorías y Niveles de PC Gamer) y vista previa de la imagen actual con su versión.

## Fuera de alcance
- Los demás eventos de socket (productos, stock y pagos) siguen igual.
- No se cambian las rutas ni los nombres de archivo existentes en ImageKit.
- No se agregan tablas ni migraciones de base de datos.

# Ajuste: /settings del admin mejor estructurada y con mejor diseño

## Objetivo
Que la página se vea como una sección de ajustes profesional, con jerarquía clara y cómoda de usar.

## Estructura nueva
- La tarjeta blanca global se vuelve transparente en esta página (solo con `:has`), para que el diseño tenga aire propio.
- Dos columnas en escritorio:
  - Menú lateral fijo con las 3 secciones (icono, descripción y estado: "2 sin publicar", "1 de 3 personalizados") y una guía corta de 3 pasos.
  - Tarjeta de la sección con un encabezado (dónde aparece en la tienda, formato y proporción, y enlace "Ver en la tienda").
- En pantallas de menos de 1100px, el menú pasa arriba en una fila deslizable.
- Carrusel: editor con una vista grande del banner elegido y una tira de 5 miniaturas numeradas.
  Si hay una imagen nueva, se comparan "Actual" y "Nueva" lado a lado. Barra fija para publicar.
- Categorías: buscador y filtro "Todas / Por publicar", en una rejilla de tarjetas.
- Niveles: 3 tarjetas verticales con su color.
- Avisos flotantes abajo a la derecha y advertencia al salir con cambios sin publicar.
- Código dividido en `components/` (menú, encabezado, vista previa, tarjeta y editor del carrusel) y `useBannerDrafts.tsx`.

## Fuera de alcance
- No cambian los endpoints ni la lógica de publicación.

---

# Ajuste: estados de carga y bloqueo en /settings (pcinbox_admin)

## Objetivo
Mientras se publica un banner, el botón que lo publica muestra un spinner y "Publicando…", los botones que podrían cambiar o descartar
imágenes quedan deshabilitados, y si el usuario recarga o cierra la pestaña el navegador muestra su alerta de "¿Salir del sitio?".

## Archivos
- `src/app/settings/useBannerDrafts.tsx`: hook `useLeaveWarning(active)` reutilizable para la alerta del navegador (borradores o petición en curso).
- `src/app/settings/page.tsx`: candado con `useRef` contra doble clic, alerta mientras hay petición, buscador/filtro/pestañas con `aria-busy`.
- `components/BannerTile.tsx`: spinner y texto "Publicando…" en el botón, `aria-busy`.
- `components/CarouselEditor.tsx`: tira de miniaturas deshabilitada al publicar, `aria-busy` en el botón.
- `settings.module.css`: el botón que está publicando no se ve deslavado (opacidad completa, cursor de espera).

## Fuera de alcance
- La navegación interna de Next (enlaces del menú del admin) no dispara `beforeunload`; solo recargar, cerrar o escribir otra URL.
- El texto de la alerta lo decide el navegador; no se puede personalizar.

---

# Fix: la portada de categoría vuelve a la imagen vieja al recargar

## Causa
- `server-proveedores` local corre con `ts-node` sin recarga desde las 10:55 a. m.: código viejo. `/banners/versions` da 404,
  la subida no guarda versión ni purga caché, y la tienda/admin piden la URL sin `?v=` → ImageKit sirve la copia en caché.
- Aun con el código nuevo, al arrancar solo se recuperaban versiones de carrusel y niveles, no de categorías.

## Cambios (`server-proveedores/src/services/banners.service.ts`)
- Recuperar también las versiones de `/{env}/banners_x_categoria/*` (búsqueda por ruta, una consulta).
- ImageKit manda: si el `fileId` real difiere del guardado, se actualiza memoria y Redis.
- Volver a leer ImageKit cada 5 minutos en segundo plano (detecta cambios hechos fuera del admin nuevo).

## Fuera de alcance
- Reiniciar el servidor del usuario lo decide él (se lanzó fuera de Cursor).

---

# Ajuste: /settings no pierde nada al recargar (pcinbox_admin)

## Objetivo
Al recargar o volver a entrar, el usuario encuentra lo que dejó: imágenes elegidas sin publicar, sección abierta,
banner seleccionado del carrusel, búsqueda y filtro de categorías.

## Archivos
- `src/app/settings/draftStore.ts` (nuevo): IndexedDB `pcinbox-admin-settings` / `drafts` con los `File` por clave de banner
  (caducan a los 7 días). Si IndexedDB no está disponible, todo sigue funcionando en memoria.
- `src/app/settings/useBannerDrafts.tsx`: cargar borradores al montar, guardar al elegir, borrar al descartar/publicar;
  `usePersistentState` (sessionStorage) para el estado de la interfaz.
- `src/app/settings/page.tsx` y `components/CarouselEditor.tsx`: usar el estado persistente.
- Alerta del navegador: siempre durante una publicación; con borradores solo si no se pudieron guardar.
- Si se recarga a media publicación, el borrador sigue ahí y se puede volver a publicar.

## Fuera de alcance
- No se guarda entre navegadores/equipos (es local del navegador).

---

# Ajuste: medidas de banners y vista previa igual a la tienda (pcinbox_admin)

## Medidas de referencia (producción)
- Carrusel 1182 × 384 (≈3:1). En la tienda: `object-fit: contain` sobre fondo oscuro, marco 3:1 en celular.
- Categoría 1812 × 708. En la tienda: proporción propia, `contain`.
- Nivel 1060 × 1484. En la tienda: marco fijo, `object-fit: cover` (recorta).

## Reglas al elegir un PNG
- Proporción a más de 10% de la esperada → no se acepta; el mensaje dice las medidas reales y las esperadas.
- Entre 2% y 10% → se acepta con aviso en la tarjeta (franjas o recorte).
- Ancho menor al 80% del recomendado → aviso de que puede verse borrosa.

## Vista previa
- Mismo marco y ajuste que la tienda por tipo (contain + fondo oscuro en carrusel, contain en categoría, cover en niveles).
- La imagen nueva muestra sus medidas reales.
- Etiquetas de la sección con las medidas recomendadas.

## Archivos
- `useSettings.tsx` (`BANNER_SPECS`, `checkBannerSize`), `useBannerDrafts.tsx` (medidas en el borrador, validación async),
  `BannerPreview.tsx` (`fit`, `dark`), `BannerTile.tsx`, `CarouselEditor.tsx`, `page.tsx`, `settings.module.css`.

## Fuera de alcance
- Validar medidas también en `server-proveedores` (requiere librería de imágenes).
- Redimensionar o recortar automáticamente.

---

# Plan: banner "Arma tu PC Gamer" de /principal editable desde el admin

## Objetivo
El GIF fijo `public/arma-tu-pc-gamer.gif` (2560 × 320, animado) se puede reemplazar desde `/settings` → "Niveles de PC Gamer",
sin socket, igual que los demás banners. Acepta PNG o GIF (para conservar animación).

## Diseño
- ImageKit: `/{env}/arma-tu-pc/arma-tu-pc-gamer.{gif|png}` (se borra el otro formato al subir).
- Versiones: `promo:armaTuPc` = fileId, `promo:armaTuPc:ext` = `gif|png`. Hidratación desde ImageKit incluida.
- Sin versión → la tienda usa el GIF local.

## Archivos
- server-proveedores: `banners.service.ts` (carpeta, claves, hidratación), `banners.controller.ts` (`updateArmaTuPcBanner`),
  `banners.route.ts` (`POST /updateArmaTuPcBanner`).
- pcinbox-client: `lib/bannerVersions.ts` (`armaTuPcBannerUrl`), `principal/PrincipalComponent.tsx`.
- pcinbox_admin: `bannerSpecs.ts` (spec 2560 × 320, formatos), `useBannerDrafts.tsx` (validar GIF/PNG por spec),
  `useSettings.tsx` (URL), `page.tsx` (tarjeta en la sección de niveles), `draftStore`/CSS si hace falta.

## Fuera de alcance
- Otros banners fijos de /principal (banner0-2, botones PC Gamer/Workstation).

---

# Ajuste: acomodar la imagen en vez de rechazarla (pcinbox_admin)

## Problema
Cualquier imagen con otra forma se rechazaba con un error; parece un fallo del sistema y obliga a editar fuera.

## Solución
- Si la proporción difiere más de 2%, se abre un editor "Acomoda la imagen" con el marco exacto del banner:
  arrastrar para mover, deslizador de zoom (desde "imagen completa" hasta 3× el relleno), color de fondo para los huecos.
- Al aceptar, se genera un PNG con la medida exacta del banner (canvas) y queda como imagen nueva.
- Aviso dentro del editor si la parte visible tiene poca resolución; si el original es GIF, aviso de que pierde la animación.
- Se quitan los avisos de "proporción un poco distinta" (ya no pueden ocurrir); queda el de resolución baja.

## Archivos
- `components/BannerFitEditor.tsx` (nuevo), `useBannerDrafts.tsx` (`useFilePicker` abre el editor),
  `bannerSpecs.ts` (reglas), `settings.module.css`.

## Fuera de alcance
- Recortar GIF conservando la animación.
