"use client";

import { useRef } from "react";
import { useTheContext } from "../services/globalContext";

type ConfirmEmptyCartOptions = {
  onConfirmEmpty: () => void | Promise<void>;
  title?: string;
  message?: string;
};

export default function useConfirmEmptyCart() {
  const { setDataModal } = useTheContext();
  const confirmingRef = useRef(false);

  const confirmEmptyCart = ({
    onConfirmEmpty,
    title = "Vaciar carrito",
    message = "Se eliminarán todos los productos de tu carrito. ¿Deseas continuar? Esta acción no se puede deshacer.",
  }: ConfirmEmptyCartOptions) => {
    confirmingRef.current = false;
    setDataModal({
      isOpen: true,
      type: "warning",
      title,
      message,
      showActions: true,
      confirmLabel: "Sí",
      cancelLabel: "No",
      confirmLoading: false,
      onClose: () =>
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          confirmLoading: false,
        })),
      onConfirm: async () => {
        if (confirmingRef.current) return;
        confirmingRef.current = true;
        setDataModal((prev) => ({ ...prev, confirmLoading: true }));
        try {
          await onConfirmEmpty();
          setDataModal((prev) => ({
            ...prev,
            isOpen: false,
            confirmLoading: false,
          }));
        } catch {
          confirmingRef.current = false;
          setDataModal((prev) => ({
            ...prev,
            confirmLoading: false,
            type: "error",
            title: "No se pudo vaciar el carrito",
            message:
              "Revisa tu conexión e intenta de nuevo. Tu carrito no se modificó.",
            confirmLabel: "Entendido",
            cancelLabel: undefined,
            showActions: true,
          }));
        }
      },
    });
  };

  return { confirmEmptyCart };
}
