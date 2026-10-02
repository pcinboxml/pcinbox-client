"use client";

import { Dispatch, SetStateAction } from "react";
import type { ModalData } from "../services/globalContext";
import ProductI from "../interfaces/products/product.interface";
import BranchSelector from "../components/branchSelector/BranchSelector";
import SessionExpiredLoginPanel from "../components/modal/SessionExpiredLoginPanel";
import { getCurrentReturnPath } from "./sessionExpiredModal";
import { hasValidAuthSession } from "./authStorage";
import { discardDeferredCartAuthModals, discardDdrAndBranchQueuedModals } from "./modalQueue";
import { getCompatibilitySources } from "./compatibilitySources";
import { findDdrIncompatibility } from "./componentCompatibility";
import { openDdrIncompatibilityModal } from "../hooks/openDdrIncompatibilityModal";
import { markDdrOverrideAccepted } from "./ddrOverride";

type ModalSetter = Dispatch<SetStateAction<ModalData>>;

function closeModal(setDataModal: ModalSetter) {
  setDataModal((prev) => ({
    ...prev,
    isOpen: false,
    children: undefined,
    source: undefined,
  }));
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

function openBranchSelectorOnly(
  setDataModal: ModalSetter,
  product: ProductI,
  options?: { comprarAhora?: boolean },
) {
  const dismiss = () => {
    discardDeferredCartAuthModals();
    discardDdrAndBranchQueuedModals();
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
    replaceCurrent: true,
    source: "branch-selector",
    onClose: dismiss,
    onConfirm: dismiss,
  });
}

export function openBranchSelectorModal(
  setDataModal: ModalSetter,
  _hasToken: boolean | null,
  product: ProductI,
  options?: { comprarAhora?: boolean; skipDdrCheck?: boolean },
) {
  // Preflight DDR antes del selector: evita elegir sucursal y luego ver la alerta.
  if (!options?.skipDdrCheck) {
    const { cart, categories } = getCompatibilitySources();
    const conflict = findDdrIncompatibility(product, cart, categories);
    if (conflict) {
      openDdrIncompatibilityModal(setDataModal, {
        conflict,
        onConfirmContinue: () => {
          markDdrOverrideAccepted(product.idProduct);
          openBranchSelectorOnly(setDataModal, product, {
            comprarAhora: options?.comprarAhora,
          });
        },
      });
      return;
    }
  }

  openBranchSelectorOnly(setDataModal, product, options);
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
