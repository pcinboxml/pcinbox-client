# Plan: cuestionario `/arma-tu-pc-gamer` (iteración 3: responsivo + temas)

## Objetivo
Que el cuestionario se vea bien en cualquier tamaño (320px hasta escritorio ancho, vertical y
horizontal, táctil y mouse) y que combine con los 6 temas de la app:
Claro, Inverso, Cyberpunk, Naranja, Morada y Azul.

## Temas
- El segundo color del degradado (`--q-accent-2`) se define por tema para que contraste con
  `--app-brand-ink` (texto encima del degradado):
  - Claro / Inverso: rojo de marca → violeta.
  - Cyberpunk: amarillo → cian (tinta negra).
  - Naranja: naranja → ámbar (tinta negra).
  - Morada: morado → fucsia.
  - Azul: azul → violeta.
- Sombras y brillos más suaves en tema claro, más intensos en temas oscuros.

## Responsivo
- Breakpoints: ≥1024 escritorio, 768–1023 tablet, 560–767 celular grande, <560 celular, <380 celular chico.
- Opciones: 2 columnas desde 640px, 1 columna abajo.
- Resultado con 2 opciones: lado a lado desde 560px, apiladas abajo.
- Vista "todas": 3 columnas siempre; badge corto ("Para ti") en pantallas chicas.
- Botones con área táctil mínima de 44px; en celular ocupan todo el ancho.
- Efectos hover solo en dispositivos con mouse (`@media (hover: hover)`); en táctil, feedback con `:active`.
- Celular horizontal (poca altura): menos espacio vertical en hero y tarjeta.

## Ajuste: "Ya sé lo que quiero"
- El enlace subrayado gris casi no se ve. Pasa a ser un botón secundario con icono de cuadrícula,
  borde y texto con el color del tema, y flecha que avanza en hover.
- Texto más claro: "Ya sé lo que quiero · Ver las 3 PCs".

## Ajuste: no perder el avance al recargar
- Guardar en `sessionStorage` también el paso actual y las respuestas parciales (vista "quiz").
- Al recargar se retoma en la misma pregunta; si lo guardado es inválido, se va a la primera
  pregunta sin responder.
- La tarjeta se muestra hasta leer lo guardado, para que no parpadee la pregunta 1.
- "Volver a responder" borra lo guardado. `sessionStorage` se limpia al cerrar la pestaña.

## Ajuste: opción "Jugar y trabajar" en la pregunta de uso
- Nueva opción (nivel intermedia): jugar y además oficina, escuela, programación o diseño ligero.
- Icono de maletín. Con 5 opciones, la última ocupa el ancho completo en la cuadrícula de 2 columnas.
- Prueba nueva en `gamerQuizRules.test.ts`.

## Ajuste: rangos de presupuesto actualizados
- Entrada: hasta $15,999 MXN · Intermedia: $16,000 a $39,999 MXN · Profesional: desde $40,000 MXN.

## Ajuste: cada pregunta cabe sin scroll en pantallas con buena altura
Medido hoy: encabezado de la app ~141px + título superior 116px + tarjeta 594px ≈ 940px.
Solo desde 640px de ancho (tablet, laptop, escritorio, TV); en celulares se mantiene el scroll.
- Altura < 960px: espacios, títulos y opciones más compactos (cabe desde ~820px).
- Altura < 820px: sin chip ni subtítulo arriba, título más chico, descripción de cada opción
  en máximo 2 líneas, stepper más pequeño (cabe desde ~690px).
- Altura < 660px: se oculta el título superior (sigue disponible para lectores de pantalla) y el
  subtítulo de la pregunta (cabe desde ~530px).
- Menos de eso: scroll normal.
- El resultado y la vista de las 3 PCs no entran en este ajuste.

## Ajuste: vista "Ver las 3 PCs" completa a primera vista
- Las 3 tarjetas siempre en fila. Su ancho sale del alto disponible
  (alto de pantalla − encabezado de la app − título y botón), respetando la proporción de la imagen,
  con mínimo de 200px y máximo de 400px. Si el ancho no alcanza, se reducen por ancho.
- Desde 640px de ancho: fila centrada; si la pantalla es muy baja, scroll vertical normal.
- Menos de 640px (celular): carrusel horizontal con scroll-snap, la siguiente tarjeta se asoma,
  aviso "Desliza para ver las 3 PCs" y se centra sola la recomendada.
- Badge corto ("Para ti") según el ancho real de la tarjeta (container query), no del viewport.

## Ajuste: la recomendación se ve completa sin scroll
- Hoy la tarjeta es vertical (imagen alta + texto debajo) y no cabe ni en laptop.
- Tarjeta horizontal en todos los tamaños: imagen a la izquierda (alto calculado con el alto
  disponible de la pantalla, mínimo 150px y máximo 440px) y a la derecha badge, nombre, motivo y botón.
- Dos recomendaciones: lado a lado desde 640px de ancho; en celular, una sobre otra y cada
  imagen usa la mitad del alto disponible.
- En el resultado se ocultan el chip y el subtítulo de arriba (el encabezado ya dice "Tu recomendación").
- El badge pasa al bloque de texto para no tapar la imagen cuando es angosta.
- En celular, "Volver a responder" y "Ver las 3 opciones" van en una fila.
- Solo si ni con los mínimos cabe, hay scroll vertical.

## Archivos
- `src/app/arma-tu-pc-gamer/arma-tu-pc-gamer.css`
- `src/app/arma-tu-pc-gamer/GamerQuiz.tsx` (badge largo/corto)

## Fuera de alcance
- No se cambian los temas globales ni `globals.css`.
- No se cambia la lógica de recomendación.

# Ajuste: tarjeta de resultado en celular (menos de 560px)

## Objetivo
Que la tarjeta no se vea apretada en celular.

## Pasos
- La imagen queda como miniatura redondeada a la izquierda (máximo 36% del ancho).
- A su lado: badge, nombre y motivo, con el texto ocupando todo el espacio restante.
- El botón "Armar esta PC" baja a una fila propia a todo el ancho.
- `--res-chrome` en celular sube para contar la fila del botón.

## Archivos
- `src/app/arma-tu-pc-gamer/arma-tu-pc-gamer.css` (bloque de 559px)

## Fuera de alcance
- Tablet y escritorio no cambian.
