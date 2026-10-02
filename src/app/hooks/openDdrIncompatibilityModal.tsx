"use client";

import { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";
import type { DdrIncompatibility } from "../utils/componentCompatibility";
import DdrIncompatibilityBody from "../components/modal/DdrIncompatibilityBody";
import { discardDeferredCartAuthModals, discardDdrAndBranchQueuedModals } from "../utils/modalQueue";

type ModalSetter = Dispatch<SetStateAction<ModalData>>;

type OpenDdrOptions = {
  conflict: DdrIncompatibility;
  onConfirmContinue: () => void | Promise<void>;
  onCancel?: () => void;
};

function isDdrModal(modal: ModalData): boolean {
  return modal.isOpen && modal.source === "ddr-compat";
}

const CONFIRM_LABEL = "Agregar de todos modos";

/** Modal de incompatibilidad; se puede cerrar con X o clic fuera (= no agregar). */
export function openDdrIncompatibilityModal(
  setDataModal: ModalSetter,
  { conflict, onConfirmContinue, onCancel }: OpenDdrOptions,
) {
  let confirming = false;

  setDataModal({
    isOpen: true,
    type: "warning",
    title: "",
    message: "",
    children: <DdrIncompatibilityBody conflict={conflict} />,
    showActions: true,
    confirmLabel: CONFIRM_LABEL,
    cancelLabel: "No agregar",
    confirmLoading: false,
    preventClose: false,
    replaceCurrent: true,
    compact: true,
    source: "ddr-compat",
    onClose: () => {
      discardDeferredCartAuthModals();
      discardDdrAndBranchQueuedModals();
      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        confirmLoading: false,
        preventClose: false,
        children: undefined,
        source: undefined,
      }));
      onCancel?.();
    },
    onConfirm: async () => {
      if (confirming) return;
      confirming = true;
      setDataModal((prev) => ({ ...prev, confirmLoading: true }));
      try {
        await onConfirmContinue();
        setDataModal((prev) => {
          // Continue ya abrió otro modal (BranchSelector): no parchear ni encolar.
          if (!isDdrModal(prev)) {
            return prev;
          }
          return {
            ...prev,
            isOpen: false,
            confirmLoading: false,
            preventClose: false,
            children: undefined,
            source: undefined,
          };
        });
      } catch {
        confirming = false;
        setDataModal((prev) => ({
          ...prev,
          confirmLoading: false,
          preventClose: false,
          children: undefined,
          source: undefined,
          type: "error",
          title: "No se pudo agregar al carrito",
          message:
            "Revisa tu conexión e intenta de nuevo. El producto no se agregó.",
          confirmLabel: "Entendido",
          cancelLabel: undefined,
          showActions: true,
        }));
      }
    },
  });
}
