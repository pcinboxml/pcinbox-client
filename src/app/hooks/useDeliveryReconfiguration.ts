"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import useCheckoutDraft, { CheckoutDraft } from "./useCheckoutDraft";
import {
  CheckoutStep,
  checkoutRoutes,
} from "../components/timeline/checkoutSteps";
import {
  getCheckoutMode,
  getCheckoutStep,
  readCheckoutSnapshot,
  setCheckoutStep,
  writeCheckoutSnapshot,
} from "../utils/checkoutStorage";
import {
  CheckoutUiSession,
  readCheckoutUiSession,
} from "../utils/checkoutSessionStorage";
import {
  getUnconfiguredDeliveryGroupKeys,
  hasCartLinesChanged,
  requiresDeliveryReconfiguration,
  snapshotToConfiguredGroupKeys,
  toCheckoutSnapshot,
} from "../utils/checkoutValidation";

export function extractConfiguredDeliveryKeys(
  draft: CheckoutDraft | null,
  uiSession: CheckoutUiSession = readCheckoutUiSession(),
): Set<string> {
  const keys = new Set<string>();

  if (draft?.deliveryGroups) {
    for (const [key, selection] of Object.entries(draft.deliveryGroups)) {
      if (selection?.shipping_method) {
        keys.add(key);
      }
    }
  }

  if (uiSession.optionEnvio) {
    for (const [key, method] of Object.entries(uiSession.optionEnvio)) {
      if (method) {
        keys.add(key);
      }
    }
  }

  return keys;
}

export type DeliveryReconfigState = {
  needsWarning: boolean;
  unconfiguredKeys: string[];
  checkoutStep: CheckoutStep;
  isPastDeliveryStep: boolean;
};

export function evaluateDeliveryReconfigState(
  products: ProductI[] | null | undefined,
  options: {
    draft: CheckoutDraft | null;
    checkoutStep: CheckoutStep | null;
    checkoutMode: string;
    uiSession?: CheckoutUiSession;
  },
): DeliveryReconfigState {
  const checkoutStep =
    options.checkoutStep ?? CheckoutStep.CONFIRMAR_PRODUCTOS;
  const isPastDeliveryStep = checkoutStep > CheckoutStep.OPCIONES_ENTREGA;
  const isAtOrPastDelivery = checkoutStep >= CheckoutStep.OPCIONES_ENTREGA;
  const isCartCheckout =
    options.checkoutMode === "cart" || getCheckoutMode() === "cart";

  const empty: DeliveryReconfigState = {
    needsWarning: false,
    unconfiguredKeys: [],
    checkoutStep,
    isPastDeliveryStep,
  };

  if (!products?.length || !isCartCheckout) {
    return empty;
  }

  const uiSession = options.uiSession ?? readCheckoutUiSession();
  const configured = extractConfiguredDeliveryKeys(options.draft, uiSession);

  // Ya pasó por opciones-entrega: solo importan grupos sin configurar (otro proveedor/sucursal)
  if (isAtOrPastDelivery && configured.size > 0) {
    const unconfigured = getUnconfiguredDeliveryGroupKeys(products, configured);
    return {
      needsWarning: unconfigured.length > 0,
      unconfiguredKeys: unconfigured,
      checkoutStep,
      isPastDeliveryStep,
    };
  }

  // Antes de completar entrega: comparar contra snapshot del carrito en confirma
  const snapshot = readCheckoutSnapshot();
  if (
    snapshot.length > 0 &&
    hasCartLinesChanged(snapshot, products) &&
    requiresDeliveryReconfiguration(snapshot, products)
  ) {
    const unconfigured = getUnconfiguredDeliveryGroupKeys(
      products,
      snapshotToConfiguredGroupKeys(snapshot),
    );
    return {
      needsWarning: unconfigured.length > 0,
      unconfiguredKeys: unconfigured,
      checkoutStep,
      isPastDeliveryStep,
    };
  }

  return empty;
}

export default function useDeliveryReconfiguration() {
  const { hasToken } = useTheContext();
  const { productsToShow, onRouterLink } = useService();
  const { checkoutMode } = useStorage();
  const { getDraft } = useCheckoutDraft();

  const productsKey = useMemo(
    () =>
      productsToShow
        ?.map(
          (p) =>
            `${p.idProduct}:${p.quantity}:${p.storeId ?? ""}:${p.price ?? ""}`,
        )
        .join("|") ?? "",
    [productsToShow],
  );

  const [state, setState] = useState<DeliveryReconfigState>({
    needsWarning: false,
    unconfiguredKeys: [],
    checkoutStep: CheckoutStep.CONFIRMAR_PRODUCTOS,
    isPastDeliveryStep: false,
  });

  const refresh = useCallback(async () => {
    let draft: CheckoutDraft | null = null;

    if (hasToken) {
      try {
        draft = await getDraft();
      } catch {
        draft = null;
      }
    }

    const step =
      getCheckoutStep() ??
      (typeof draft?.checkoutStep === "number"
        ? (draft.checkoutStep as CheckoutStep)
        : null);

    const next = evaluateDeliveryReconfigState(productsToShow, {
      draft,
      checkoutStep: step,
      checkoutMode,
    });

    if (!next.needsWarning && productsToShow?.length) {
      writeCheckoutSnapshot(toCheckoutSnapshot(productsToShow));
    }

    setState(next);
    return next;
  }, [checkoutMode, getDraft, hasToken, productsKey, productsToShow]);

  useEffect(() => {
    void refresh();
  }, [refresh, productsKey]);

  const goToDeliveryOptions = useCallback(() => {
    setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);
    onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
  }, [onRouterLink]);

  const warningMessage = state.isPastDeliveryStep
    ? "Agregaste productos de otro proveedor o sucursal sin opción de entrega configurada. Debes configurar la entrega antes de continuar."
    : "Tu carrito incluye productos de otro proveedor o sucursal. Configura la opción de entrega antes de continuar.";

  return {
    ...state,
    warningMessage,
    refresh,
    goToDeliveryOptions,
  };
}
