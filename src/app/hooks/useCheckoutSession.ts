"use client";

import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useStorage from "../services/useStorage";
import {
  clearCheckoutProgressStorage,
  clearCheckoutSnapshot,
  clearBuyNowSession,
  clearPostPurchaseStorage,
  persistBuyNowSession,
  setCheckoutMode,
  setCheckoutStep,
  toBuyNowSession,
  writeBuyNowSession,
  writeCheckoutSnapshot,
} from "../utils/checkoutStorage";
import { toCheckoutSnapshot } from "../utils/checkoutValidation";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import useCartSync from "./useCartSync";
import useCheckoutDraft from "./useCheckoutDraft";
import {
  completeCartCleanupForOrder,
  isCartAlreadyCleanedForOrder,
  shouldClearCartForOrder,
} from "../utils/checkoutOrderCleanup";

export type AbandonBuyNowResult = {
  restoredCart: boolean;
};

export default function useCheckoutSession() {
  const { setBuyNowProduct, buyNowProduct, hasToken, dataCart } = useTheContext();
  const { setCheckoutMode: setCheckoutModeState, handleRemoveStorageDataCart } =
    useStorage();
  const { saveDraft, clearDraft } = useCheckoutDraft();
  const { clearCartEverywhere } = useCartSync();

  const startBuyNow = (product: ProductI, quantity: number) => {
    const session = persistBuyNowSession(product, quantity);
    const buyNowLine: ProductI = {
      ...product,
      quantity: session.quantity,
      storeId: session.storeId ?? undefined,
    };

    setCheckoutModeState("buy_now");
    setCheckoutStep(CheckoutStep.CONFIRMAR_PRODUCTOS);
    setBuyNowProduct(buyNowLine);

    if (!hasToken) {
      writeCheckoutSnapshot(toCheckoutSnapshot([buyNowLine]));
    }

    if (hasToken) {
      void saveDraft({
        checkoutMode: "buy_now",
        checkoutStep: CheckoutStep.CONFIRMAR_PRODUCTOS,
        buyNow: {
          idProduct: session.idProduct,
          quantity: session.quantity,
          storeId: session.storeId,
        },
        deliveryGroups: {},
      });
    }
  };

  /**
   * Abandona compra inmediata. Si hay carrito, restaura el flujo de carrito
   * en confirma-productos sin tocar el carrito en BD ni dataCartStorage.
   */
  const abandonBuyNow = (cartProducts?: ProductI[]): AbandonBuyNowResult => {
    const cart = cartProducts ?? dataCart ?? [];

    clearBuyNowSession();
    setBuyNowProduct(null);
    clearCheckoutProgressStorage();

    if (cart.length > 0) {
      setCheckoutModeState("cart");
      setCheckoutMode("cart");
      writeCheckoutSnapshot(toCheckoutSnapshot(cart));
      setCheckoutStep(CheckoutStep.CONFIRMAR_PRODUCTOS);

      if (hasToken) {
        void saveDraft({
          checkoutMode: "cart",
          checkoutStep: CheckoutStep.CONFIRMAR_PRODUCTOS,
          buyNow: null,
          deliveryGroups: {},
        });
      }

      return { restoredCart: true };
    }

    setCheckoutModeState("cart");
    setCheckoutMode(null);
    clearCheckoutSnapshot();
    setCheckoutStep(null);

    if (hasToken) {
      void saveDraft({
        checkoutMode: "cart",
        buyNow: null,
        deliveryGroups: {},
      });
    }

    return { restoredCart: false };
  };

  const clearBuyNow = () => {
    abandonBuyNow();
  };

  const updateBuyNowStore = (storeId: number) => {
    if (!buyNowProduct) return;

    const updated: ProductI = {
      ...buyNowProduct,
      storeId,
    };

    setBuyNowProduct(updated);

    if (!hasToken) {
      writeBuyNowSession(toBuyNowSession(updated, Number(updated.quantity) || 1));
      writeCheckoutSnapshot(toCheckoutSnapshot([updated]));
    } else {
      void saveDraft({
        checkoutMode: "buy_now",
        buyNow: {
          idProduct: updated.idProduct,
          quantity: Number(updated.quantity) || 1,
          storeId,
        },
      });
    }
  };

  /** Entra al checkout del carrito abandonando cualquier sesión buy_now activa. */
  const enterCartCheckout = (products: ProductI[]) => {
    clearBuyNowSession();
    setBuyNowProduct(null);
    clearCheckoutProgressStorage();
    setCheckoutModeState("cart");
    setCheckoutMode("cart");
    writeCheckoutSnapshot(toCheckoutSnapshot(products));
    setCheckoutStep(CheckoutStep.CONFIRMAR_PRODUCTOS);

    if (hasToken) {
      void saveDraft({
        checkoutMode: "cart",
        checkoutStep: CheckoutStep.CONFIRMAR_PRODUCTOS,
        buyNow: null,
        deliveryGroups: {},
      });
    }
  };

  /** Solo progreso de checkout (localStorage). No toca el carrito en BD ni dataCartStorage. */
  const resetCheckoutProgress = () => {
    clearPostPurchaseStorage();
    setBuyNowProduct(null);
    void clearDraft();
  };

  /**
   * Vacía carrito + buy now + progreso de checkout cuando el pedido ya fue creado
   * (transferencia OpenPay, efectivo en sucursal, OXXO, comprar ahora, etc.).
   */
  const clearCartAfterOrderPlaced = async (
    orderId?: number | string | null,
  ): Promise<boolean> => {
    const decision = shouldClearCartForOrder(orderId);
    if (!decision.allowed) {
      return false;
    }

    resetCheckoutProgress();
    setCheckoutModeState("cart");

    if (!hasToken) {
      handleRemoveStorageDataCart();
      completeCartCleanupForOrder(decision.orderId);
      return true;
    }

    try {
      await clearCartEverywhere();
    } catch (error) {
      console.error(
        "[checkout] Error al vaciar carrito tras crear pedido:",
        error,
      );
      handleRemoveStorageDataCart();
    }

    completeCartCleanupForOrder(decision.orderId);
    return true;
  };

  /**
   * Vacía carrito + progreso de checkout cuando el pago queda confirmado.
   * El socket de pago confirmado es evento en vivo; no aplica guard de historial.
   */
  const clearCartAfterPaymentConfirmed = async (
    orderId?: number | string | null,
  ) => {
    if (orderId != null && isCartAlreadyCleanedForOrder(orderId)) {
      return;
    }

    resetCheckoutProgress();
    setCheckoutModeState("cart");

    if (!hasToken) {
      handleRemoveStorageDataCart();
      if (orderId != null) {
        completeCartCleanupForOrder(orderId);
      }
      return;
    }

    try {
      await clearCartEverywhere();
    } catch (error) {
      console.error("[cart] Error al vaciar carrito tras pago confirmado:", error);
      handleRemoveStorageDataCart();
    }

    if (orderId != null) {
      completeCartCleanupForOrder(orderId);
    }
  };

  return {
    startBuyNow,
    abandonBuyNow,
    clearBuyNow,
    updateBuyNowStore,
    enterCartCheckout,
    resetCheckoutProgress,
    clearCartAfterOrderPlaced,
    clearCartAfterPaymentConfirmed,
  };
}
