"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import useCheckoutDraft, { CheckoutDraft } from "./useCheckoutDraft";
import { invalidateCheckoutDraftCache } from "../utils/checkoutDraftCache";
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
  deliveryGroupKeyFromProduct,
} from "../utils/checkoutValidation";
import {
  buildInvalidShippingWarningMessage,
  computeShippingMethodAdjustments,
  findInvalidShippingSelections,
} from "../utils/checkoutShippingEligibility";
import {
  buildAutoDigitalShippingSelections,
  isConfiguredShippingMethod,
} from "../utils/deliveryReconfig.utils";
import {
  collectPendingDeliveryKeys,
  writeDeliveryReconfigFocusKeys,
} from "../utils/deliveryReconfigFocus";

const CHECKOUT_RECONFIG_PATH_PREFIXES = [
  "/confirma-productos",
  "/opciones-entrega",
  "/forma-de-pago",
  "/resumen",
];

function isCheckoutReconfigPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return CHECKOUT_RECONFIG_PATH_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );
}

export function extractConfiguredDeliveryKeys(
  draft: CheckoutDraft | null,
  uiSession: CheckoutUiSession = readCheckoutUiSession(),
): Set<string> {
  const keys = new Set<string>();

  if (draft?.deliveryGroups) {
    for (const [key, selection] of Object.entries(draft.deliveryGroups)) {
      if (isConfiguredShippingMethod(selection?.shipping_method)) {
        keys.add(key);
      }
    }
  }

  if (uiSession.optionEnvio) {
    for (const [key, method] of Object.entries(uiSession.optionEnvio)) {
      if (isConfiguredShippingMethod(method)) {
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
      if (isConfiguredShippingMethod(selection?.shipping_method)) {
        selections[key] = String(selection.shipping_method);
      }
    }
  }

  if (uiSession.optionEnvio) {
    for (const [key, method] of Object.entries(uiSession.optionEnvio)) {
      if (isConfiguredShippingMethod(method)) {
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

function sameReconfigState(
  a: DeliveryReconfigState,
  b: DeliveryReconfigState,
): boolean {
  return (
    a.needsWarning === b.needsWarning &&
    a.isPastDeliveryStep === b.isPastDeliveryStep &&
    a.checkoutStep === b.checkoutStep &&
    a.shippingWarningMessage === b.shippingWarningMessage &&
    a.unconfiguredKeys.join("|") === b.unconfiguredKeys.join("|") &&
    a.invalidShippingKeys.join("|") === b.invalidShippingKeys.join("|")
  );
}

/**
 * Detecta si hay bloques nuevos (proveedor + sucursal) sin opción de entrega.
 * Aplica a CUALQUIER producto (PCInBOX, TechSmart, Dicotech, etc.).
 * Las licencias digitales ya vienen autoconfiguradas antes de evaluar.
 */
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
  const snapshot = readCheckoutSnapshot();
  const snapshotGroupKeys = snapshotToConfiguredGroupKeys(snapshot);

  const invalidShipping = findInvalidShippingForProducts(
    products,
    options.draft,
    uiSession,
  );

  // Métodos inválidos (ej. Estafeta que ya no aplica) → pedir reconfiguración.
  if (invalidShipping.length > 0) {
    return {
      needsWarning: true,
      unconfiguredKeys: [],
      invalidShippingKeys: invalidShipping.map((item) => item.groupKey),
      shippingWarningMessage:
        buildInvalidShippingWarningMessage(invalidShipping),
      checkoutStep,
      isPastDeliveryStep,
    };
  }

  // Baseline: métodos ya elegidos; si se perdieron, grupos del snapshot previo.
  const baselineConfigured =
    configured.size > 0 ? configured : snapshotGroupKeys;

  // Desde opciones-entrega en adelante: cualquier bloque nuevo sin método.
  if (isAtOrPastDelivery && baselineConfigured.size > 0) {
    const unconfigured = getUnconfiguredDeliveryGroupKeys(
      products,
      baselineConfigured,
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

  // En confirma (u otros): si el carrito cambió y aparecen grupos nuevos.
  if (
    snapshot.length > 0 &&
    hasCartLinesChanged(snapshot, products) &&
    requiresDeliveryReconfiguration(snapshot, products)
  ) {
    const unconfigured = getUnconfiguredDeliveryGroupKeys(
      products,
      baselineConfigured.size > 0 ? baselineConfigured : snapshotGroupKeys,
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
  const pathname = usePathname();
  const { hasToken } = useTheContext();
  const { productsToShow, onRouterLink } = useService();
  const { checkoutMode } = useStorage();
  const { getDraft, saveDraft } = useCheckoutDraft();

  const productsKey = useMemo(
    () =>
      productsToShow
        ?.map(
          (p) =>
            `${p.idProduct}:${p.quantity}:${p.storeId ?? ""}:${p.providerId ?? ""}`,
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

  const productsToShowRef = useRef(productsToShow);
  const getDraftRef = useRef(getDraft);
  const saveDraftRef = useRef(saveDraft);
  const checkoutModeRef = useRef(checkoutMode);
  const hasTokenRef = useRef(hasToken);
  const stateRef = useRef(state);
  const refreshInFlightRef = useRef(false);
  const forceDraftRef = useRef(false);

  productsToShowRef.current = productsToShow;
  getDraftRef.current = getDraft;
  saveDraftRef.current = saveDraft;
  checkoutModeRef.current = checkoutMode;
  hasTokenRef.current = hasToken;
  stateRef.current = state;

  const refresh = useCallback(async (productsOverride?: ProductI[]) => {
    // Esperar refresh en curso (p. ej. effect de productsKey) antes de
    // sincronizar post-borrado, para no devolver estado stale.
    while (refreshInFlightRef.current) {
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    refreshInFlightRef.current = true;

    try {
      const products = productsOverride ?? productsToShowRef.current;
      let draft: CheckoutDraft | null = null;

      if (hasTokenRef.current) {
        try {
          draft = await getDraftRef.current({
            force: forceDraftRef.current || Boolean(productsOverride),
          });
        } catch {
          draft = null;
        } finally {
          forceDraftRef.current = false;
        }
      }

      let uiSession = readCheckoutUiSession();

      // Si el carrito cambió (p. ej. borraron líneas en /resumen), limpia
      // selecciones UI de grupos que ya no existen para no contaminar el baseline.
      if (products?.length && uiSession.optionEnvio) {
        const validKeys = new Set(
          products.map((product) => deliveryGroupKeyFromProduct(product)),
        );
        const nextOptionEnvio = Object.fromEntries(
          Object.entries(uiSession.optionEnvio).filter(([key]) =>
            validKeys.has(key),
          ),
        );
        if (
          Object.keys(nextOptionEnvio).length !==
          Object.keys(uiSession.optionEnvio).length
        ) {
          writeCheckoutUiSession({ optionEnvio: nextOptionEnvio });
          uiSession = { ...uiSession, optionEnvio: nextOptionEnvio };
        }
      }

      // Tras borrar/cambiar líneas: alinear snapshot y podar draft en servidor
      // ANTES de evaluar warnings (evita grupos huérfanos / snapshot stale).
      if (productsOverride && products?.length) {
        writeCheckoutSnapshot(toCheckoutSnapshot(products));
        if (hasTokenRef.current) {
          try {
            const saved = await saveDraftRef.current({});
            if (saved) {
              draft = {
                ...(draft || {}),
                ...saved,
                deliveryGroups:
                  saved.deliveryGroups ?? draft?.deliveryGroups,
              };
            }
          } catch {
            // El summary/confirm volverá a validar.
          }
        }
      }

      let selections = buildShippingSelections(draft, uiSession);

      // 1) Licencias digitales nuevas → método digital automático.
      const digitalAuto = buildAutoDigitalShippingSelections(
        products,
        selections,
      );
      if (digitalAuto.changed) {
        selections = digitalAuto.nextSelections;
        writeCheckoutUiSession({ optionEnvio: selections });
        uiSession = { ...uiSession, optionEnvio: selections };

        // Persistir siempre (aunque no hubiera draft previo): el summary del
        // servidor solo mira deliveryGroups del borrador.
        const deliveryGroups = { ...(draft?.deliveryGroups || {}) };
        for (const key of digitalAuto.autoKeys) {
          deliveryGroups[key] = {
            ...(deliveryGroups[key] || {}),
            shipping_method: selections[key],
            idAddress: deliveryGroups[key]?.idAddress ?? null,
            wantsInsurance: deliveryGroups[key]?.wantsInsurance ?? null,
          };
        }
        try {
          const saved = await saveDraftRef.current({ deliveryGroups });
          draft = {
            ...(draft || {}),
            ...(saved || {}),
            deliveryGroups: saved?.deliveryGroups ?? deliveryGroups,
          };
        } catch {
          draft = { ...(draft || {}), deliveryGroups };
        }
      }

      // 2) Ajuste de carriers inválidos (Estafeta → PE, etc.).
      if (products?.length) {
        const adjustment = computeShippingMethodAdjustments(
          products,
          selections,
        );

        if (adjustment.changed) {
          writeCheckoutUiSession({ optionEnvio: adjustment.nextSelections });
          uiSession = readCheckoutUiSession();
          selections = adjustment.nextSelections;

          if (draft?.deliveryGroups) {
            const deliveryGroups = { ...draft.deliveryGroups };

            for (const [key, method] of Object.entries(
              adjustment.nextSelections,
            )) {
              if (!deliveryGroups[key] || !method) continue;
              deliveryGroups[key] = {
                ...deliveryGroups[key],
                shipping_method: method,
              };
            }

            for (const key of adjustment.clearedKeys) {
              if (!deliveryGroups[key]) continue;
              deliveryGroups[key] = {
                ...deliveryGroups[key],
                shipping_method: "",
              };
            }

            try {
              const saved = await saveDraftRef.current({ deliveryGroups });
              if (saved) {
                draft = {
                  ...draft,
                  deliveryGroups: saved.deliveryGroups ?? deliveryGroups,
                };
              }
            } catch {
              // La UI seguirá mostrando advertencia si aplica.
            }
          }
        }
      }

      const step =
        getCheckoutStep() ??
        (typeof draft?.checkoutStep === "number"
          ? (draft.checkoutStep as CheckoutStep)
          : null);

      const next = evaluateDeliveryReconfigState(products, {
        draft,
        checkoutStep: step,
        checkoutMode: checkoutModeRef.current,
        uiSession,
      });

      // Snapshot al día solo si ya no hay pendientes (evita “olvidar” grupos nuevos).
      // Con productsOverride el snapshot ya se alineó arriba.
      if (!productsOverride && !next.needsWarning && products?.length) {
        writeCheckoutSnapshot(toCheckoutSnapshot(products));
      }

      setState((prev) => (sameReconfigState(prev, next) ? prev : next));
      return next;
    } catch {
      const fallback: DeliveryReconfigState = {
        needsWarning: false,
        unconfiguredKeys: [],
        invalidShippingKeys: [],
        shippingWarningMessage: null,
        checkoutStep:
          getCheckoutStep() ?? CheckoutStep.CONFIRMAR_PRODUCTOS,
        isPastDeliveryStep: false,
      };
      setState((prev) => (sameReconfigState(prev, fallback) ? prev : fallback));
      return fallback;
    } finally {
      refreshInFlightRef.current = false;
    }
  }, [productsKey]);

  useEffect(() => {
    void refresh();
  }, [refresh, productsKey, checkoutMode, hasToken]);

  // Navegación (incl. flechas atrás/adelante) y bfcache: re-evaluar con draft fresco.
  useEffect(() => {
    if (!isCheckoutReconfigPath(pathname)) return;

    forceDraftRef.current = true;
    invalidateCheckoutDraftCache();
    void refresh();
  }, [pathname, refresh]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted || !isCheckoutReconfigPath(pathname)) return;
      forceDraftRef.current = true;
      invalidateCheckoutDraftCache();
      void refresh();
    };

    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname, refresh]);

  const goToDeliveryOptions = useCallback(
    (pendingKeys?: string[]) => {
      try {
        const keys =
          pendingKeys && pendingKeys.length > 0
            ? pendingKeys
            : collectPendingDeliveryKeys(stateRef.current);

        writeDeliveryReconfigFocusKeys(keys);
        setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);

        if (hasTokenRef.current) {
          void saveDraftRef
            .current({ checkoutStep: CheckoutStep.OPCIONES_ENTREGA })
            .catch(() => {
              // La navegación local sigue siendo la fuente de verdad.
            });
        }

        onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
      } catch {
        // no-op
      }
    },
    [onRouterLink],
  );

  const warningMessage =
    state.shippingWarningMessage ??
    (state.isPastDeliveryStep
      ? "Agregaste productos de otro proveedor o bodega sin opción de entrega. Configura la entrega de esos productos antes de continuar."
      : "Tu carrito incluye productos de otro proveedor o bodega. Configura la opción de entrega de cada bloque antes de continuar.");

  return {
    ...state,
    warningMessage,
    refresh,
    goToDeliveryOptions,
  };
}
