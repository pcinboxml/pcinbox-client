"use client";

import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useStorage from "../services/useStorage";
import {
  clearCheckoutProgressStorage,
  clearCheckoutSnapshot,
  clearBuyNowSession,
  clearPostPurchaseStorage,
  getCheckoutMode,
  getCheckoutStep,
  persistBuyNowSession,
  readBuyNowSession,
  setCheckoutMode,
  setCheckoutStep,
  toBuyNowSession,
  writeBuyNowSession,
  writeCheckoutSnapshot,
} from "../utils/checkoutStorage";
import {
  clearCartCheckoutStash,
  hasActiveCartCheckoutProgress,
  restoreCartCheckoutStash,
  stashCartCheckoutProgress,
} from "../utils/checkoutCartProgressStash";
import { clearCheckoutUiSession } from "../utils/checkoutSessionStorage";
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

function isBuyNowActive(
  buyNowProduct: ProductI | null | undefined,
): boolean {
  return (
    buyNowProduct != null ||
    getCheckoutMode() === "buy_now" ||
    readBuyNowSession() != null
  );
}

export default function useCheckoutSession() {
  const { setBuyNowProduct, buyNowProduct, hasToken, dataCart } = useTheContext();
  const { setCheckoutMode: setCheckoutModeState, handleRemoveStorageDataCart } =
    useStorage();
  const { saveDraft, clearDraft } = useCheckoutDraft();
  const { clearCartEverywhere } = useCartSync();

  const startBuyNow = (product: ProductI, quantity: number) => {
    // Guarda progreso del carrito para no pisarlo con comprar-ahora.
    if (hasActiveCartCheckoutProgress()) {
      stashCartCheckoutProgress();
      clearCheckoutUiSession();
    }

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
      // Nuevo buy_now: no heredar entrega/pago del carrito anterior.
      void saveDraft({
        checkoutMode: "buy_now",
        checkoutStep: CheckoutStep.CONFIRMAR_PRODUCTOS,
        buyNow: {
          idProduct: session.idProduct,
          quantity: session.quantity,
          storeId: session.storeId,
        },
        deliveryGroups: null,
        paymentMethod: null,
      });
    }
  };

  /**
   * Abandona compra inmediata.
   * - Sin buy_now activo → no-op (no tumba checkout de carrito).
   * - Con stash de carrito → restaura step/entrega/UI.
   * - Sin stash → vuelve a confirma de carrito limpio.
   */
  const abandonBuyNow = (cartProducts?: ProductI[]): AbandonBuyNowResult => {
    const hadBuyNow = isBuyNowActive(buyNowProduct);

    clearBuyNowSession();
    setBuyNowProduct(null);

    if (!hadBuyNow) {
      return { restoredCart: false };
    }

    const cart = cartProducts ?? dataCart ?? [];
    const stash = restoreCartCheckoutStash();

    if (stash) {
      setCheckoutModeState("cart");
      setCheckoutMode("cart");

      if (cart.length > 0) {
        writeCheckoutSnapshot(toCheckoutSnapshot(cart));
      }

      if (hasToken) {
        void saveDraft({
          checkoutMode: "cart",
          checkoutStep:
            stash.step ?? CheckoutStep.CONFIRMAR_PRODUCTOS,
          buyNow: null,
        });
      }

      return { restoredCart: cart.length > 0 };
    }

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
          deliveryGroups: null,
          paymentMethod: null,
        });
      }

      return { restoredCart: true };
    }

    setCheckoutModeState("cart");
    setCheckoutMode(null);
    clearCheckoutSnapshot();
    setCheckoutStep(null);
    clearCartCheckoutStash();

    if (hasToken) {
      void clearDraft();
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

  /**
   * Entra / retoma checkout de carrito.
   * Si venía de buy_now, abandona restaurando stash.
   * Si ya hay progreso de carrito, lo conserva.
   */
  const enterCartCheckout = (products: ProductI[]) => {
    if (isBuyNowActive(buyNowProduct)) {
      abandonBuyNow(products);
      return;
    }

    const currentStep = getCheckoutStep();
    const midCartCheckout =
      getCheckoutMode() === "cart" &&
      currentStep != null &&
      currentStep > CheckoutStep.CONFIRMAR_PRODUCTOS;

    setCheckoutModeState("cart");
    setCheckoutMode("cart");
    writeCheckoutSnapshot(toCheckoutSnapshot(products));

    if (midCartCheckout) {
      if (hasToken) {
        void saveDraft({
          checkoutMode: "cart",
          buyNow: null,
        });
      }
      return;
    }

    clearCheckoutProgressStorage();
    clearCartCheckoutStash();
    setCheckoutStep(CheckoutStep.CONFIRMAR_PRODUCTOS);

    if (hasToken) {
      void saveDraft({
        checkoutMode: "cart",
        checkoutStep: CheckoutStep.CONFIRMAR_PRODUCTOS,
        buyNow: null,
        deliveryGroups: null,
        paymentMethod: null,
      });
    }
  };

  const resetCheckoutProgress = () => {
    clearPostPurchaseStorage();
    clearCartCheckoutStash();
    setBuyNowProduct(null);
    void clearDraft();
  };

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
