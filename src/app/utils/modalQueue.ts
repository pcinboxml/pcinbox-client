import type { ModalData } from "../services/globalContext";

/** Origen del modal para prioridad / dedupe. */
export type ModalSource =
  | "default"
  | "phone-prompt"
  | "session-expired"
  | "ddr-compat"
  | "branch-selector"
  | "pc-builder-warehouse"
  | "pc-builder-finish-block"
  | "pc-builder-finish"
  | "pc-builder-notice"
  | "pc-builder-pick-confirm"
  | "pc-builder-quote";

const MAX_QUEUE = 6;

let queue: ModalData[] = [];

function modalKey(modal: Pick<ModalData, "source" | "title">): string {
  return `${modal.source || "default"}::${String(modal.title || "")}`;
}

export function isPhonePromptModal(
  modal: Pick<ModalData, "source" | "title">,
): boolean {
  if (modal.source === "phone-prompt") return true;
  const title = String(modal.title || "");
  return (
    title === "Agrega tu teléfono de WhatsApp" ||
    title === "WhatsApp requerido" ||
    title === "Agrega tu teléfono"
  );
}

export function isCriticalModal(
  modal: Pick<ModalData, "source" | "title">,
): boolean {
  if (modal.source === "session-expired") return true;
  const title = String(modal.title || "");
  return title === "Sesión expirada" || title === "Inicia sesión";
}

/** Mismo modal abierto → permitir patch (loading, message, etc.). */
function isUpdateToCurrent(previous: ModalData, next: ModalData): boolean {
  if (!previous.isOpen || !next.isOpen) return false;
  if (previous.source === "phone-prompt" && next.source === "phone-prompt") {
    return true;
  }
  if (previous.source === "session-expired" && next.source === "session-expired") {
    return true;
  }
  if (previous.source === "ddr-compat" && next.source === "ddr-compat") {
    return true;
  }
  if (
    previous.source === "branch-selector" &&
    next.source === "branch-selector"
  ) {
    return true;
  }
  return Boolean(previous.title) && previous.title === next.title;
}

export function enqueueModal(modal: ModalData, front = false): void {
  if (!modal?.isOpen) return;

  const key = modalKey(modal);
  queue = queue.filter((item) => modalKey(item) !== key);

  if (front) queue.unshift(modal);
  else queue.push(modal);

  while (queue.length > MAX_QUEUE) {
    queue.shift();
  }
}

export function takeNextQueuedModal(): ModalData | null {
  const next = queue.shift() ?? null;
  return next;
}

export function clearModalQueue(): void {
  queue = [];
}

export function getModalQueueLength(): number {
  return queue.length;
}

export function removeQueuedBySource(source: ModalSource): void {
  queue = queue.filter((item) => (item.source || "default") !== source);
}

/** Modales de login encolados tras intentar carrito/compra con BranchSelector abierto. */
export function isDeferredCartAuthModal(
  modal: Pick<ModalData, "title" | "message">,
): boolean {
  const title = String(modal.title || "");
  if (
    title === "Sesión requerida" ||
    title === "Inicia sesión" ||
    title === "Sesión expirada"
  ) {
    return true;
  }
  if (title === "Información") {
    const msg = typeof modal.message === "string" ? modal.message : "";
    return /iniciar sesi[oó]n/i.test(msg);
  }
  return false;
}

export function discardDeferredCartAuthModals(): void {
  queue = queue.filter((item) => !isDeferredCartAuthModal(item));
}

/** Limpia duplicados de DDR / BranchSelector encolados por error. */
export function discardDdrAndBranchQueuedModals(): void {
  queue = queue.filter((item) => {
    const source = item.source || "default";
    return source !== "ddr-compat" && source !== "branch-selector";
  });
}

/**
 * Política de cola global:
 * - idle + open → mostrar
 * - open con otro visible → encolar (no pisar)
 * - update del modal actual → aplicar
 * - replaceCurrent → reemplazar sin encolar el anterior
 * - close → aplicar (el context abre el siguiente)
 * - crítico → reemplaza y reencola el desplazado al frente
 */
export function resolveModalUpdate(
  previous: ModalData,
  next: ModalData,
): ModalData {
  // Cerrar siempre
  if (!next.isOpen) {
    return next;
  }

  // Nada visible → abrir
  if (!previous.isOpen) {
    return next;
  }

  // Patch del modal actual
  if (isUpdateToCurrent(previous, next)) {
    return next;
  }

  // Reemplazo explícito del flujo (mismo “paso” UX, otro contenido)
  if (next.replaceCurrent) {
    return { ...next, replaceCurrent: false };
  }

  // Crítico: interrumpe y el actual espera su turno después
  if (isCriticalModal(next)) {
    if (!isCriticalModal(previous)) {
      enqueueModal(previous, true);
    }
    // Evitar duplicar el mismo crítico en cola
    queue = queue.filter((item) => !isCriticalModal(item));
    return next;
  }

  // Ya hay modal: el nuevo espera (obligatorios al frente)
  enqueueModal(next, Boolean(next.preventClose));
  return previous;
}

/** @deprecated compat: el diferido de WhatsApp ahora es la cola global */
export function takeDeferredModal(): ModalData | null {
  return takeNextQueuedModal();
}

export function clearDeferredModal(): void {
  clearModalQueue();
}
