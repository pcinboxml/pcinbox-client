import type { Dispatch, SetStateAction } from "react";
import { createElement } from "react";
import StockShortageModalContent from "../components/checkout/StockShortageModalContent";
import type { ModalData } from "../services/globalContext";
import ProductI from "../interfaces/products/product.interface";
import { sanitizeErrorMessage } from "./errorSanitizer";
import {
  buildStockShortageRows,
  isStockShortageMessage,
} from "./stockShortage.utils";

type OpenStockShortageModalArgs = {
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  message: string;
  products?: ProductI[] | null;
  onReviewProducts?: () => void;
};

function normalizePath(path: string | null | undefined): string {
  if (!path) return "";
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

/** En estas rutas ya se puede cambiar sucursal; no hace falta salir. */
export function canAdjustCheckoutProductsOnPath(
  pathname: string | null | undefined,
): boolean {
  const path = normalizePath(pathname);
  return path === "/resumen" || path === "/confirma-productos";
}

export function tryOpenStockShortageModal({
  setDataModal,
  message,
  products,
  onReviewProducts,
}: OpenStockShortageModalArgs): boolean {
  if (!isStockShortageMessage(message)) return false;

  const sanitized = sanitizeErrorMessage(message);
  const rows = buildStockShortageRows(sanitized, products);

  const close = () => setDataModal((prev) => ({ ...prev, isOpen: false }));

  const review = () => {
    close();
    onReviewProducts?.();
  };

  setDataModal({
    isOpen: true,
    type: "error",
    title: "Stock insuficiente",
    message: createElement(StockShortageModalContent, {
      rows,
      fallbackMessage: rows.length === 0 ? sanitized : undefined,
    }),
    showActions: true,
    confirmLabel: onReviewProducts ? "Revisar productos" : "Entendido",
    cancelLabel: onReviewProducts ? "Cerrar" : "",
    onConfirm: onReviewProducts ? review : close,
    onClose: close,
  });

  return true;
}
