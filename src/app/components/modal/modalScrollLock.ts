/**
 * modalScrollLock.ts
 *
 * Bloquea el scroll del contenedor principal mientras un modal está abierto y
 * lo restaura SIN salto visual al cerrarlo.
 *
 * ─ Estrategia por tipo de contenedor ────────────────────────────────────────
 *
 * CASO A — Contenedor custom (#scroll-container, div overflow-y:auto)
 *   Solo se bloquea el overflow. El scrollTop del elemento se PRESERVA
 *   automáticamente cuando cambia overflow: el navegador no lo resetea.
 *   NO se usa position:fixed porque quitar ese estilo produce un reflow que
 *   hace que el browser muestre scrollTop=0 por un frame, causando el
 *   "jump al top" que queremos evitar.
 *
 * CASO B — Fallback window/body
 *   El body no tiene scrollTop propio (scrollea el viewport). La única forma
 *   fiable de bloquearlo sin salto es position:fixed + top:-scrollY en el body.
 *   Al restaurar se quitan los estilos y se llama window.scrollTo
 *   sincrónicamente.
 *
 * ────────────────────────────────────────────────────────────────────────────
 */

const SCROLL_CONTAINER_ID = "scroll-container";

/** scrollTop activo mientras hay un lock. Útil para código externo que
 *  necesita saber la posición "real" cuando el overflow está bloqueado. */
let activeLockScrollTop: number | null = null;

export function getActiveLockScrollTop(): number | null {
  return activeLockScrollTop;
}

// ── API pública ───────────────────────────────────────────────────────────────

/**
 * Restaura el scroll del contenedor de forma directa.
 * Úsala solo si necesitas forzar la restauración desde código externo;
 * normalmente el cleanup de lockPageScroll lo hace por ti.
 */
export function restorePageScrollPosition(scrollTop: number): void {
  const container = document.getElementById(SCROLL_CONTAINER_ID);
  if (container) {
    container.scrollTop = scrollTop;
  } else {
    window.scrollTo(0, scrollTop);
  }
}

/**
 * Alias que usa el scrollTop guardado durante el último lock activo.
 * No-op si no hay lock activo.
 */
export function restorePageScrollAfterModalClose(): void {
  if (activeLockScrollTop == null) return;
  restorePageScrollPosition(activeLockScrollTop);
}

/**
 * Bloquea el scroll del contenedor principal y devuelve su función de unlock.
 *
 * Uso dentro de useLayoutEffect:
 *   const unlock = lockPageScroll();
 *   return unlock;          ← React lo llama como cleanup
 */
export function lockPageScroll(): () => void {
  const container = document.getElementById(SCROLL_CONTAINER_ID);

  // Helper para restaurar el scroll sobre múltiples frames asegurando que el reflow
  // y cualquier foco restaurado por el navegador no sobreescriban la posición correcta.
  // Mantiene activeLockScrollTop activo hasta terminar para evitar que eventos intermedios
  // (e.g. con scrollTop = 0) se guarden en sessionStorage.
  const restoreScrollPositionMultipleFrames = (
    targetContainer: HTMLElement | null,
    targetScrollTop: number,
    onComplete: () => void
  ) => {
    const apply = () => {
      if (targetContainer) {
        targetContainer.scrollTop = targetScrollTop;
      } else {
        window.scrollTo(0, targetScrollTop);
      }
    };

    apply();

    requestAnimationFrame(() => {
      apply();
      requestAnimationFrame(() => {
        apply();
        requestAnimationFrame(() => {
          apply();
          onComplete();
        });
      });
    });
  };

  // ── CASO A: contenedor custom (div overflow-y:auto) ─────────────────────
  if (container) {
    const scrollTop = container.scrollTop;
    activeLockScrollTop = scrollTop;

    // Guardamos SOLO las propiedades que vamos a tocar
    const savedOverflow = container.style.overflow;
    const savedOverflowX = container.style.overflowX;
    const savedOverflowY = container.style.overflowY;
    const savedPaddingRight = container.style.paddingRight;

    // Compensar la desaparición del scrollbar para evitar layout shift
    const scrollbarWidth = container.offsetWidth - container.clientWidth;

    // Solo bloquear overflow — scrollTop se preserva automáticamente.
    // El browser NO resetea scrollTop cuando cambia overflow.
    container.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      container.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      // Restaurar overflow.
      container.style.overflow = savedOverflow;
      container.style.overflowX = savedOverflowX;
      container.style.overflowY = savedOverflowY;
      container.style.paddingRight = savedPaddingRight;

      restoreScrollPositionMultipleFrames(container, scrollTop, () => {
        activeLockScrollTop = null;
      });
    };
  }

  // ── CASO B: fallback window / body (sin contenedor custom) ──────────────
  // Para el body NO podemos usar solo overflow:hidden porque window.scrollY
  // es una propiedad del viewport, no del elemento. Necesitamos position:fixed.
  const scrollY = window.scrollY;
  activeLockScrollTop = scrollY;

  const savedBody = {
    position: document.body.style.position,
    top: document.body.style.top,
    left: document.body.style.left,
    right: document.body.style.right,
    width: document.body.style.width,
    overflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
  };

  document.body.style.position = "fixed";
  document.body.style.top = `-${scrollY}px`;
  document.body.style.left = "0";
  document.body.style.right = "0";
  document.body.style.width = "100%";
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";

  return () => {
    // Restaurar estilos y posición en el mismo bloque sincrónico
    document.body.style.position = savedBody.position;
    document.body.style.top = savedBody.top;
    document.body.style.left = savedBody.left;
    document.body.style.right = savedBody.right;
    document.body.style.width = savedBody.width;
    document.documentElement.style.overflow = savedBody.overflow;
    document.body.style.overflow = savedBody.bodyOverflow;

    restoreScrollPositionMultipleFrames(null, scrollY, () => {
      activeLockScrollTop = null;
    });
  };
}
