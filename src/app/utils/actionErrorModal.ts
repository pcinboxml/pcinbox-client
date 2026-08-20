"use client";

import { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";

type ModalSetter = Dispatch<SetStateAction<ModalData>>;

function closeModal(setDataModal: ModalSetter) {
  setDataModal((prev) => ({ ...prev, isOpen: false }));
}

/** Error modal estándar para fallos de red/acción en checkout y UX general. */
export function openActionErrorModal(
  setDataModal: ModalSetter,
  options?: {
    title?: string;
    message?: string;
  },
) {
  setDataModal({
    isOpen: true,
    type: "error",
    title: options?.title ?? "No se pudo completar la acción",
    message:
      options?.message ??
      "Hubo un problema al procesar tu solicitud. Revisa tu conexión e intenta de nuevo.",
    showActions: true,
    onClose: () => closeModal(setDataModal),
    onConfirm: () => closeModal(setDataModal),
  });
}
