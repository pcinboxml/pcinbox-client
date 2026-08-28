"use client";

import { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";
import ProductI from "../interfaces/products/product.interface";
import BranchSelector from "../components/branchSelector/BranchSelector";
import SessionExpiredLoginPanel from "../components/modal/SessionExpiredLoginPanel";
import { getCurrentReturnPath } from "./sessionExpiredModal";
import { hasValidAuthSession } from "./authStorage";
import { discardDeferredCartAuthModals } from "./modalQueue";

type ModalSetter = Dispatch<SetStateAction<ModalData>>;

function closeModal(setDataModal: ModalSetter) {
  setDataModal((prev) => ({ ...prev, isOpen: false, children: undefined }));
}

export function openCartAuthRequiredModal(
  setDataModal: ModalSetter,
  options?: { replaceCurrent?: boolean },
) {
  if (hasValidAuthSession()) return;

  const redirectTo = getCurrentReturnPath();
  const onClose = () => closeModal(setDataModal);

  setDataModal({
    isOpen: true,
    type: "info",
    title: "Inicia sesión",
    message:
      "Necesitas una cuenta para agregar productos al carrito o comprar.",
    showActions: false,
    replaceCurrent: options?.replaceCurrent ?? false,
    children: (
      <SessionExpiredLoginPanel returnUrl={redirectTo} onClose={onClose} />
    ),
    onClose,
    onConfirm: onClose,
  });
}

export function openBranchSelectorModal(
  setDataModal: ModalSetter,
  _hasToken: boolean | null,
  product: ProductI,
  options?: { comprarAhora?: boolean },
) {
  // Siempre mostrar BranchSelector; el login se pide al confirmar carrito/compra
  // (replaceCurrent) para que aparezca de inmediato, no al cerrar este modal.
  const dismiss = () => {
    discardDeferredCartAuthModals();
    closeModal(setDataModal);
  };

  setDataModal({
    isOpen: true,
    message: (
      <BranchSelector
        productSelected={product}
        comprarAhora={options?.comprarAhora}
      />
    ),
    title: "",
    type: "success",
    showActions: false,
    onClose: dismiss,
    onConfirm: dismiss,
  });
}

export function needsBranchSelector(product: ProductI): boolean {
  const stockRows = product?.product_stock;
  return (
    (product?.isPC == 0 || (product as { isPc?: number }).isPc == 0) &&
    Array.isArray(stockRows) &&
    stockRows.length > 0 &&
    Number(product?.providerId) !== 1
  );
}
