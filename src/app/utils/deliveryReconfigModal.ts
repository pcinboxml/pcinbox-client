import type { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";
import { writeDeliveryReconfigFocusKeys } from "./deliveryReconfigFocus";

type OpenDeliveryReconfigModalArgs = {
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  message: string;
  title?: string;
  pendingGroupKeys?: string[];
  onGoToDeliveryOptions: () => void;
};

/**
 * Modal de reconfiguración de entrega.
 * Aceptar, Cancelar, X o click fuera → siempre navega a /opciones-entrega.
 */
export function openDeliveryReconfigModal({
  setDataModal,
  message,
  title = "Configuración de entrega requerida",
  pendingGroupKeys = [],
  onGoToDeliveryOptions,
}: OpenDeliveryReconfigModalArgs) {
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    writeDeliveryReconfigFocusKeys(pendingGroupKeys);
    setDataModal((prev) => ({ ...prev, isOpen: false }));
    onGoToDeliveryOptions();
  };

  setDataModal({
    isOpen: true,
    type: "info",
    title,
    message,
    showActions: true,
    confirmLabel: "Aceptar",
    cancelLabel: "Cancelar",
    onConfirm: finish,
    onClose: finish,
  });
}
