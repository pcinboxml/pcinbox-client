import type { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";
import { removeQueuedBySource } from "./modalQueue";

export type PhonePromptMode = "reminder" | "required";

type PhonePromptModalPayload = Omit<ModalData, "isOpen"> & { isOpen?: boolean };

type OpenPhonePromptArgs = {
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  mode: PhonePromptMode;
  modal: PhonePromptModalPayload;
};

/**
 * Abre el modal de teléfono vía cola global (`setDataModal` → `resolveModalUpdate`).
 * Si hay otro modal visible, espera turno (required con preventClose entra al frente).
 * @returns siempre true: el prompt quedó visible o encolado.
 */
export function openPhonePromptModal({
  setDataModal,
  mode,
  modal,
}: OpenPhonePromptArgs): boolean {
  setDataModal({
    ...modal,
    isOpen: true,
    source: "phone-prompt",
    preventClose: mode === "required" ? true : Boolean(modal.preventClose),
  });
  return true;
}

/** Quita prompts de teléfono pendientes en la cola (p. ej. al salir de /resumen). */
export function clearPendingPhonePrompt(): void {
  removeQueuedBySource("phone-prompt");
}

/** @deprecated compat — la cola drena sola al cerrar. */
export function flushPendingPhonePrompt(_isModalOpen: boolean): boolean {
  return false;
}

export function hasPendingPhonePrompt(): boolean {
  return false;
}
