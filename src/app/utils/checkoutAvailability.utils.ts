import { Dispatch, SetStateAction } from "react";
import ProductI from "../interfaces/products/product.interface";
import { ModalData } from "../services/globalContext";
import { resolveProductMaxStock } from "./cartLineHelpers";

export type CheckoutLineAvailabilityIssue = {
  product: ProductI;
  kind: "out_of_stock" | "insufficient_stock" | "inactive";
  requested: number;
  available: number;
};

export function getCheckoutLineAvailabilityIssue(
  product: ProductI,
): CheckoutLineAvailabilityIssue | null {
  const available = resolveProductMaxStock(product);
  const requested = Number(product.quantity ?? 1);

  if (product.active === 0) {
    return { product, kind: "inactive", requested, available: 0 };
  }

  if (available <= 0) {
    return { product, kind: "out_of_stock", requested, available: 0 };
  }

  if (requested > available) {
    return {
      product,
      kind: "insufficient_stock",
      requested,
      available,
    };
  }

  return null;
}

export function getCheckoutAvailabilityIssues(
  products: ProductI[] | null | undefined,
): CheckoutLineAvailabilityIssue[] {
  if (!products?.length) return [];

  return products
    .map(getCheckoutLineAvailabilityIssue)
    .filter((issue): issue is CheckoutLineAvailabilityIssue => issue != null);
}

export function canCompleteCheckoutPayment(
  products: ProductI[] | null | undefined,
): boolean {
  if (!products?.length) return false;
  return getCheckoutAvailabilityIssues(products).length === 0;
}

export function describeCheckoutLineIssue(
  issue: CheckoutLineAvailabilityIssue,
): string {
  const name = issue.product.name || `Producto #${issue.product.idProduct}`;

  if (issue.kind === "inactive") {
    return `${name}: actualmente no se encuentra disponible`;
  }

  if (issue.kind === "out_of_stock") {
    return `${name}: ya no tiene stock en la sucursal o proveedor seleccionado`;
  }

  return `${name}: pediste ${issue.requested} pero solo hay ${issue.available} disponible(s)`;
}

export function buildCheckoutAvailabilityAlertMessage(
  products: ProductI[] | null | undefined,
): string | null {
  const issues = getCheckoutAvailabilityIssues(products);
  if (!issues.length) return null;

  const lines = issues.map((issue) => `• ${describeCheckoutLineIssue(issue)}`);

  return [
    "No puedes continuar con el pago por los siguientes motivos:",
    "",
    ...lines,
    "",
    "Revisa tu carrito, ajusta la cantidad o cambia de sucursal si aplica.",
  ].join("\n");
}

export function checkoutAvailabilitySignature(
  products: ProductI[] | null | undefined,
): string {
  return (
    products
      ?.map((product) => {
        const issue = getCheckoutLineAvailabilityIssue(product);
        const available = resolveProductMaxStock(product);
        return `${product.idProduct}:${product.storeId ?? ""}:${product.quantity}:${product.price}:${available}:${issue?.kind ?? "ok"}`;
      })
      .join("|") ?? ""
  );
}

type ModalSetter = Dispatch<SetStateAction<ModalData>>;

export function blockCheckoutIfUnavailable(
  products: ProductI[] | null | undefined,
  setDataModal: ModalSetter,
): boolean {
  const message = buildCheckoutAvailabilityAlertMessage(products);
  if (!message) return false;

  setDataModal({
    isOpen: true,
    type: "error",
    title: "No puedes continuar con el pago",
    message,
    showActions: true,
    onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
    onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
  });

  return true;
}
