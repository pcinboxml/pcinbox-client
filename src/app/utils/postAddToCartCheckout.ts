import type ProductI from "../interfaces/products/product.interface";
import type { CheckoutDraft } from "../hooks/useCheckoutDraft";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import {
  getCheckoutMode,
  getCheckoutStep,
  writeCheckoutSnapshot,
} from "./checkoutStorage";
import { toCheckoutSnapshot } from "./checkoutValidation";
import { evaluateDeliveryReconfigState } from "../hooks/useDeliveryReconfiguration";

type HandlePostAddArgs = {
  products: ProductI[];
  hasToken: boolean;
  getDraft: () => Promise<CheckoutDraft | null>;
};

/**
 * Tras agregar al carrito en un checkout ya avanzado:
 * - mismo bloque configurado → actualiza snapshot (sin modal / sin redirect)
 * - bloque(s) nuevo(s) → no interrumpe; el modal lo muestran
 *   /forma-de-pago y /resumen vía useCheckoutGuard
 */
export async function handlePostAddToCartCheckout({
  products,
  hasToken,
  getDraft,
}: HandlePostAddArgs): Promise<void> {
  if (!products?.length) return;
  if (getCheckoutMode() !== "cart") return;

  const step = getCheckoutStep();
  if (step == null || step < CheckoutStep.OPCIONES_ENTREGA) {
    return;
  }

  let draft: CheckoutDraft | null = null;
  if (hasToken) {
    try {
      draft = await getDraft();
    } catch {
      draft = null;
    }
  }

  const reconfig = evaluateDeliveryReconfigState(products, {
    draft,
    checkoutStep: step,
    checkoutMode: "cart",
  });

  // Solo sync snapshot si la entrega sigue válida; si hay warning,
  // no tocar snapshot ni abrir modal (se avisa en forma-de-pago / resumen).
  if (!reconfig.needsWarning) {
    writeCheckoutSnapshot(toCheckoutSnapshot(products));
  }
}
