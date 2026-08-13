import type { Dispatch, SetStateAction } from "react";
import type ProductI from "../interfaces/products/product.interface";
import type { ModalData } from "../services/globalContext";
import type { CheckoutDraft } from "../hooks/useCheckoutDraft";
import {
  CheckoutStep,
  checkoutRoutes,
} from "../components/timeline/checkoutSteps";
import {
  getCheckoutMode,
  getCheckoutStep,
  setCheckoutStep,
  writeCheckoutSnapshot,
} from "./checkoutStorage";
import { toCheckoutSnapshot } from "./checkoutValidation";
import { evaluateDeliveryReconfigState } from "../hooks/useDeliveryReconfiguration";
import { buildReconfigWarningSignature } from "./deliveryReconfig.utils";
import { openDeliveryReconfigModal } from "./deliveryReconfigModal";
import {
  collectPendingDeliveryKeys,
  markDeliveryReconfigPrompted,
  shouldPromptDeliveryReconfig,
  writeDeliveryReconfigFocusKeys,
} from "./deliveryReconfigFocus";

type HandlePostAddArgs = {
  products: ProductI[];
  hasToken: boolean;
  getDraft: () => Promise<CheckoutDraft | null>;
  saveDraft: (partial: CheckoutDraft) => Promise<CheckoutDraft | undefined>;
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  onRouterLink: (path: string) => void;
};

/**
 * Tras agregar al carrito en un checkout ya avanzado:
 * - mismo bloque configurado → solo actualiza snapshot (sin modal / sin redirect)
 * - bloque(s) nuevo(s) → modal → /opciones-entrega
 */
export async function handlePostAddToCartCheckout({
  products,
  hasToken,
  getDraft,
  saveDraft,
  setDataModal,
  onRouterLink,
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

  if (!reconfig.needsWarning) {
    writeCheckoutSnapshot(toCheckoutSnapshot(products));
    return;
  }

  const pendingKeys = collectPendingDeliveryKeys(reconfig);
  const signature = buildReconfigWarningSignature(reconfig);
  if (!shouldPromptDeliveryReconfig(signature)) return;

  markDeliveryReconfigPrompted(signature);
  setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);

  const message =
    reconfig.shippingWarningMessage ||
    "Agregaste productos de otro proveedor o sucursal sin opción de entrega. Configura la entrega de esos productos antes de continuar.";

  openDeliveryReconfigModal({
    setDataModal,
    message,
    pendingGroupKeys: pendingKeys,
    onGoToDeliveryOptions: () => {
      writeCheckoutSnapshot(toCheckoutSnapshot(products));
      writeDeliveryReconfigFocusKeys(pendingKeys);
      setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);
      if (hasToken) {
        void saveDraft({ checkoutStep: CheckoutStep.OPCIONES_ENTREGA }).catch(
          () => {},
        );
      }
      onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
    },
  });
}
