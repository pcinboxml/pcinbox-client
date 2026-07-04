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
  writeCheckoutUiSession,
} from "../utils/checkoutSessionStorage";
import {
  getUnconfiguredDeliveryGroupKeys,
  hasCartLinesChanged,
  requiresDeliveryReconfiguration,
  snapshotToConfiguredGroupKeys,
  toCheckoutSnapshot,
} from "../utils/checkoutValidation";
import {
  buildInvalidShippingWarningMessage,
  computeShippingMethodAdjustments,
  findInvalidShippingSelections,
} from "../utils/checkoutShippingEligibility";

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
  invalidShippingKeys: string[];
  shippingWarningMessage: string | null;
  checkoutStep: CheckoutStep;
  isPastDeliveryStep: boolean;
};

function buildShippingSelections(
  draft: CheckoutDraft | null,
  uiSession: CheckoutUiSession,
): Record<string, string> {
  const selections: Record<string, string> = {};

  if (draft?.deliveryGroups) {
    for (const [key, selection] of Object.entries(draft.deliveryGroups)) {
      if (selection?.shipping_method) {
        selections[key] = selection.shipping_method;
      }
    }
  }

  if (uiSession.optionEnvio) {
    for (const [key, method] of Object.entries(uiSession.optionEnvio)) {
      if (method) {
        selections[key] = method;
      }
    }
  }

  return selections;
}

function findInvalidShippingForProducts(
  products: ProductI[],
  draft: CheckoutDraft | null,
  uiSession: CheckoutUiSession,
) {
  const selections = buildShippingSelections(draft, uiSession);
  return findInvalidShippingSelections(products, selections);
}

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
    invalidShippingKeys: [],
    shippingWarningMessage: null,
    checkoutStep,
    isPastDeliveryStep,
  };

  if (!products?.length || !isCartCheckout) {
    return empty;
  }

  const uiSession = options.uiSession ?? readCheckoutUiSession();
  const configured = extractConfiguredDeliveryKeys(options.draft, uiSession);
  const invalidShipping = findInvalidShippingForProducts(
    products,
    options.draft,
    uiSession,
  );

  if (invalidShipping.length > 0) {
    return {
      needsWarning: true,
      unconfiguredKeys: [],
      invalidShippingKeys: invalidShipping.map((item) => item.groupKey),
      shippingWarningMessage: buildInvalidShippingWarningMessage(invalidShipping),
      checkoutStep,
      isPastDeliveryStep,
    };
  }

  // Ya pasó por opciones-entrega: solo importan grupos sin configurar (otro proveedor/sucursal)
  if (isAtOrPastDelivery && configured.size > 0) {
    const unconfigured = getUnconfiguredDeliveryGroupKeys(products, configured);
    return {
      needsWarning: unconfigured.length > 0,
      unconfiguredKeys: unconfigured,
      invalidShippingKeys: [],
      shippingWarningMessage: null,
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
      invalidShippingKeys: [],
      shippingWarningMessage: null,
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
  const { getDraft, saveDraft } = useCheckoutDraft();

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
    invalidShippingKeys: [],
    shippingWarningMessage: null,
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

    let uiSession = readCheckoutUiSession();

    if (productsToShow?.length) {
      const currentSelections =
        uiSession.optionEnvio ??
        buildShippingSelections(draft, uiSession);
      const adjustment = computeShippingMethodAdjustments(
        productsToShow,
        currentSelections,
      );

      if (adjustment.changed) {
        writeCheckoutUiSession({ optionEnvio: adjustment.nextSelections });
        uiSession = readCheckoutUiSession();

        if (draft?.deliveryGroups) {
          const deliveryGroups = { ...draft.deliveryGroups };

          for (const [key, method] of Object.entries(adjustment.nextSelections)) {
            if (!deliveryGroups[key] || !method) {
              continue;
            }
            deliveryGroups[key] = {
              ...deliveryGroups[key],
              shipping_method: method,
            };
          }

          for (const key of adjustment.clearedKeys) {
            if (!deliveryGroups[key]) {
              continue;
            }
            deliveryGroups[key] = {
              ...deliveryGroups[key],
              shipping_method: "",
            };
          }

          try {
            const saved = await saveDraft({ deliveryGroups });
            if (saved) {
              draft = { ...draft, deliveryGroups: saved.deliveryGroups ?? deliveryGroups };
            }
          } catch {
            // si falla el borrador, la UI seguirá mostrando advertencia
          }
        }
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
      uiSession,
    });

    if (!next.needsWarning && productsToShow?.length) {
      writeCheckoutSnapshot(toCheckoutSnapshot(productsToShow));
    }

    setState(next);
    return next;
  }, [checkoutMode, getDraft, hasToken, productsKey, productsToShow, saveDraft]);

  useEffect(() => {
    void refresh();
  }, [refresh, productsKey]);

  const goToDeliveryOptions = useCallback(() => {
    setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);
    onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
  }, [onRouterLink]);

  const warningMessage =
    state.shippingWarningMessage ??
    (state.isPastDeliveryStep
      ? "Agregaste productos de otro proveedor o sucursal sin opción de entrega configurada. Debes configurar la entrega antes de continuar."
      : "Tu carrito incluye productos de otro proveedor o sucursal. Configura la opción de entrega antes de continuar.");

  return {
    ...state,
    warningMessage,
    refresh,
    goToDeliveryOptions,
  };
}
