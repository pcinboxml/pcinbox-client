import type { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";

export type PhonePromptMode = "reminder" | "required";

type PhonePromptModalPayload = Omit<ModalData, "isOpen"> & { isOpen?: boolean };

type OpenPhonePromptArgs = {
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  mode: PhonePromptMode;
  modal: PhonePromptModalPayload;
};

type PendingPhonePrompt = {
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  mode: PhonePromptMode;
  modal: PhonePromptModalPayload;
};

/** Cola de 1: si hay modal abierto, el prompt de teléfono espera (no pisa). */
let pendingPhonePrompt: PendingPhonePrompt | null = null;

/**
 * Abre el modal de teléfono SOLO si no hay otro modal abierto.
 * Nunca cierra ni reemplaza modales existentes.
 * Si `mode === "required"` y hay modal abierto, queda en cola y se abre al quedar idle.
 */
export function openPhonePromptModal({
  setDataModal,
  mode,
  modal,
}: OpenPhonePromptArgs): boolean {
  let opened = false;

  setDataModal((previous) => {
    if (previous.isOpen) {
      if (mode === "required") {
        pendingPhonePrompt = { setDataModal, mode, modal };
      }
      return previous;
    }

    // Si hay un required en cola, el reminder no se cuela delante.
    if (mode === "reminder" && pendingPhonePrompt) {
      return previous;
    }

    pendingPhonePrompt = null;
    opened = true;
    return {
      ...modal,
      isOpen: true,
      preventClose: mode === "required" ? true : Boolean(modal.preventClose),
    };
  });

  return opened;
}

/**
 * Llamar cuando `dataModal.isOpen` pase a `false`.
 * Si había un prompt obligatorio en cola, lo abre sin pisar nada.
 */
export function flushPendingPhonePrompt(isModalOpen: boolean): boolean {
  if (isModalOpen || !pendingPhonePrompt) return false;

  const next = pendingPhonePrompt;
  pendingPhonePrompt = null;
  return openPhonePromptModal(next);
}

export function clearPendingPhonePrompt(): void {
  pendingPhonePrompt = null;
}
