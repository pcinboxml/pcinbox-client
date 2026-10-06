"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import useCheckoutDraft, { CheckoutDraft } from "./useCheckoutDraft";
import {
  invalidateCheckoutDraftCache,
  setCheckoutDraftCache,
} from "../utils/checkoutDraftCache";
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
  forgetDeliveryMethods,
  readCheckoutUiSession,
  readDeliveryMethodStash,
  rememberDeliveryMethods,
  writeCheckoutUiSession,
} from "../utils/checkoutSessionStorage";
import {
  deliveryGroupKeyFromProduct,
  getUnconfiguredDeliveryGroupKeys,
  hasCartLinesChanged,
  requiresDeliveryReconfiguration,
  retainDeliveryRecordsForProducts,
  snapshotToConfiguredGroupKeys,
  toCheckoutSnapshot,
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

let deliveryDraftWriteQueue: Promise<unknown> = Promise.resolve();

/** Una sola escritura de deliveryGroups a la vez (hay varias instancias del hook). */
export function enqueueDeliveryDraftWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = deliveryDraftWriteQueue.then(task, task);
  deliveryDraftWriteQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

let deliveryEvalSeq = 0;
let deliveryEvalAppliedSeq = 0;
let deliveryEvalChain: Promise<void> = Promise.resolve();
let deliveryEvalResult: DeliveryReconfigState | null = null;
const deliveryEvalListeners = new Set<(state: DeliveryReconfigState) => void>();

function claimDeliveryEval(): number {
  deliveryEvalSeq += 1;
  return deliveryEvalSeq;
}

function isDeliveryEvalCurrent(seq: number): boolean {
  return seq === deliveryEvalSeq;
}

function publishDeliveryEval(seq: number, state: DeliveryReconfigState) {
  if (seq !== deliveryEvalSeq) return;
  deliveryEvalAppliedSeq = seq;
  deliveryEvalResult = state;
  deliveryEvalListeners.forEach((listener) => listener(state));
}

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

function pruneCheckoutUiSession(
  uiSession: CheckoutUiSession,
  products: ProductI[],
): CheckoutUiSession {
  return {
    ...uiSession,
    optionEnvio: retainDeliveryRecordsForProducts(uiSession.optionEnvio, products),
    seguroEnvioRequired: retainDeliveryRecordsForProducts(
      uiSession.seguroEnvioRequired,
      products,
    ),
    addressByStore: retainDeliveryRecordsForProducts(
      uiSession.addressByStore,
      products,
    ),
  };
}

/** El borrador que se evalúa no debe conservar grupos del producto ya eliminado. */
function withActiveDeliveryGroups(
  draft: CheckoutDraft | null,
  products: ProductI[] | null | undefined,
): CheckoutDraft | null {
  if (!draft?.deliveryGroups || !products?.length) return draft;
  const deliveryGroups = retainDeliveryRecordsForProducts(
    draft.deliveryGroups,
    products,
  );
  const previousKeys = Object.keys(draft.deliveryGroups);
  const removed = previousKeys.some((key) => !(key in deliveryGroups));
  if (!removed) return draft;
  return { ...draft, deliveryGroups };
}

function mergeStashIntoDraft(
  draft: CheckoutDraft | null,
  products: ProductI[] | null | undefined,
): { draft: CheckoutDraft | null; changed: boolean } {
  const stash = readDeliveryMethodStash();
  const deliveryGroups = { ...(draft?.deliveryGroups ?? {}) };
  let changed = false;

  for (const product of products ?? []) {
    const key = deliveryGroupKeyFromProduct(product);
    const stashed = stash[key];
    if (!stashed?.shipping_method || deliveryGroups[key]?.shipping_method) continue;
    deliveryGroups[key] = {
      shipping_method: stashed.shipping_method,
      idAddress: stashed.idAddress ?? null,
      wantsInsurance: stashed.wantsInsurance ?? null,
    };
    changed = true;
  }

  if (!changed) return { draft, changed: false };
  return { draft: { ...(draft ?? {}), deliveryGroups }, changed: true };
}

function mergeStashIntoSession(
  uiSession: CheckoutUiSession,
  products: ProductI[] | null | undefined,
): { uiSession: CheckoutUiSession; changed: boolean } {
  const stash = readDeliveryMethodStash();
  const optionEnvio = { ...(uiSession.optionEnvio ?? {}) };
  const addressByStore = { ...(uiSession.addressByStore ?? {}) };
  const seguroEnvioRequired = { ...(uiSession.seguroEnvioRequired ?? {}) };
  let changed = false;

  for (const product of products ?? []) {
    const key = deliveryGroupKeyFromProduct(product);
    const stashed = stash[key];
    if (!stashed?.shipping_method || optionEnvio[key]) continue;
    optionEnvio[key] = stashed.shipping_method;
    if (stashed.idAddress && addressByStore[key] == null) {
      addressByStore[key] = stashed.idAddress;
    }
    if (
      (stashed.wantsInsurance === "si" || stashed.wantsInsurance === "no") &&
      !seguroEnvioRequired[key]
    ) {
      seguroEnvioRequired[key] = stashed.wantsInsurance;
    }
    changed = true;
  }

  if (!changed) return { uiSession, changed: false };
  return {
    uiSession: { ...uiSession, optionEnvio, addressByStore, seguroEnvioRequired },
    changed: true,
  };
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
  const forceDraftRef = useRef(false);
  const lastResultRef = useRef(state);

  productsToShowRef.current = productsToShow;
  getDraftRef.current = getDraft;
  saveDraftRef.current = saveDraft;
  checkoutModeRef.current = checkoutMode;
  hasTokenRef.current = hasToken;
  stateRef.current = state;

  const runRefreshRef = useRef<
    (
      products: ProductI[] | null | undefined,
      isStale: () => boolean,
    ) => Promise<DeliveryReconfigState | null>
  >(async () => null);

  runRefreshRef.current = async (products, isStale) => {
    try {
      let draft: CheckoutDraft | null = null;
      const forceDraft = forceDraftRef.current;

      if (hasTokenRef.current) {
        try {
          draft = await getDraftRef.current({ force: forceDraft });
        } catch {
          draft = null;
        }
      }

      // Otro refresh (carrito ya actualizado) quedó en cola: no guardar ni
      // evaluar con esta lista.
      if (isStale()) {
        if (forceDraft) forceDraftRef.current = true;
        return null;
      }
      forceDraftRef.current = false;

      let uiSession = readCheckoutUiSession();

      const persistActiveGroups = async (
        source: CheckoutDraft | null,
        requested: NonNullable<CheckoutDraft["deliveryGroups"]>,
      ): Promise<CheckoutDraft | null> => {
        if (!hasTokenRef.current || isStale()) return source;
        const active = retainDeliveryRecordsForProducts(requested, products);
        const previous = source?.deliveryGroups ?? {};
        const previousKeys = Object.keys(previous).filter(
          (key) => previous[key] != null,
        );
        const activeKeys = Object.keys(active);
        const hasOrphan = previousKeys.some((key) => !(key in active));
        const same =
          !hasOrphan &&
          previousKeys.length === activeKeys.length &&
          activeKeys.every((key) => {
            const nextGroup = active[key];
            const prevGroup = previous[key];
            return (
              nextGroup?.shipping_method === prevGroup?.shipping_method &&
              (nextGroup?.idAddress ?? null) === (prevGroup?.idAddress ?? null) &&
              (nextGroup?.wantsInsurance ?? null) ===
                (prevGroup?.wantsInsurance ?? null)
            );
          });
        if (same) return source;

        const saved = await enqueueDeliveryDraftWrite(async () => {
          if (isStale()) return undefined;
          // Un merge parcial dejaría la bodega o el proveedor ya eliminado.
          if (hasOrphan) {
            await saveDraftRef.current({ deliveryGroups: null });
            if (!activeKeys.length) return undefined;
          }
          return saveDraftRef.current({ deliveryGroups: active });
        });
        if (isStale()) return null;
        const next: CheckoutDraft = {
          ...(source || {}),
          ...(saved || {}),
          deliveryGroups: active,
        };
        setCheckoutDraftCache(next);
        return next;
      };

      rememberDeliveryMethods(draft?.deliveryGroups, uiSession);

      const restoredDraft = mergeStashIntoDraft(draft, products);
      draft = restoredDraft.draft;
      const restoredSession = mergeStashIntoSession(uiSession, products);
      uiSession = restoredSession.uiSession;

      if (restoredSession.changed && !isStale()) {
        writeCheckoutUiSession({
          optionEnvio: uiSession.optionEnvio,
          seguroEnvioRequired: uiSession.seguroEnvioRequired,
          addressByStore: uiSession.addressByStore,
        });
      }

      if (products?.length && !isStale()) {
        const activeGroups = retainDeliveryRecordsForProducts(
          draft?.deliveryGroups,
          products,
        );
        try {
          const persisted = await persistActiveGroups(draft, activeGroups);
          if (persisted === null) return null;
          draft = persisted;
        } catch {
          draft = { ...(draft || {}), deliveryGroups: activeGroups };
        }
      }

      if (isStale()) return null;

      // La evaluación usa solo grupos del carrito visible.
      // El servidor también: si sobra la bodega de un producto eliminado,
      // responde que los grupos no coinciden con el checkout.
      const draftForEval = withActiveDeliveryGroups(draft, products) ?? draft;
      const sessionForEval = products?.length
        ? pruneCheckoutUiSession(uiSession, products)
        : uiSession;

      let selections = buildShippingSelections(draftForEval, sessionForEval);

      // Si un refresh anterior alcanzó a vaciar el draft, reponer los métodos
      // que la sesión todavía tiene para el carrito vigente.
      if (products?.length && hasTokenRef.current) {
        const draftHasMethod = Object.values(draft?.deliveryGroups ?? {}).some(
          (group) => Boolean(group?.shipping_method),
        );
        const missing = Object.entries(selections).filter(
          ([key, method]) =>
            Boolean(method) && !draft?.deliveryGroups?.[key]?.shipping_method,
        );
        if (!draftHasMethod && missing.length && !isStale()) {
          const deliveryGroups = retainDeliveryRecordsForProducts(
            draft?.deliveryGroups,
            products,
          );
          for (const [key, method] of missing) {
            deliveryGroups[key] = {
              ...(deliveryGroups[key] || {}),
              shipping_method: method,
              idAddress: deliveryGroups[key]?.idAddress ?? null,
              wantsInsurance: deliveryGroups[key]?.wantsInsurance ?? null,
            };
          }
          try {
            const persisted = await persistActiveGroups(draft, deliveryGroups);
            if (persisted === null) return null;
            draft = persisted;
            selections = buildShippingSelections(draft, uiSession);
          } catch {
            draft = { ...(draft || {}), deliveryGroups };
          }
          if (isStale()) return null;
        }
      }

      // 1) Licencias digitales nuevas → método digital automático.
      const digitalAuto = buildAutoDigitalShippingSelections(
        products,
        selections,
      );
      if (digitalAuto.changed) {
        if (isStale()) return null;
        selections = digitalAuto.nextSelections;
        const optionEnvio = {
          ...(readCheckoutUiSession().optionEnvio ?? {}),
          ...selections,
        };
        writeCheckoutUiSession({ optionEnvio });
        uiSession = { ...uiSession, optionEnvio: selections };

        const deliveryGroups = retainDeliveryRecordsForProducts(
          draft?.deliveryGroups,
          products,
        );
        for (const key of digitalAuto.autoKeys) {
          deliveryGroups[key] = {
            ...(deliveryGroups[key] || {}),
            shipping_method: selections[key],
            idAddress: deliveryGroups[key]?.idAddress ?? null,
            wantsInsurance: deliveryGroups[key]?.wantsInsurance ?? null,
          };
        }
        try {
          const persisted = await persistActiveGroups(draft, deliveryGroups);
          if (persisted === null) return null;
          draft = persisted;
          rememberDeliveryMethods(draft?.deliveryGroups, uiSession);
        } catch {
          draft = { ...(draft || {}), deliveryGroups };
        }
        if (isStale()) return null;
      }

      // 2) Ajuste de carriers inválidos (Estafeta → PE, etc.).
      if (products?.length) {
        const adjustment = computeShippingMethodAdjustments(
          products,
          selections,
        );

        if (adjustment.changed) {
          if (isStale()) return null;
          const optionEnvio = {
            ...(readCheckoutUiSession().optionEnvio ?? {}),
            ...adjustment.nextSelections,
          };
          for (const key of adjustment.clearedKeys) {
            delete optionEnvio[key];
          }
          writeCheckoutUiSession({ optionEnvio });
          forgetDeliveryMethods(adjustment.clearedKeys);
          uiSession = readCheckoutUiSession();
          selections = adjustment.nextSelections;

          if (draft?.deliveryGroups || adjustment.changed) {
            const deliveryGroups = retainDeliveryRecordsForProducts(
              draft?.deliveryGroups,
              products,
            );

            for (const [key, method] of Object.entries(
              adjustment.nextSelections,
            )) {
              if (!method) continue;
              deliveryGroups[key] = {
                ...(deliveryGroups[key] || {
                  shipping_method: method,
                  idAddress: null,
                  wantsInsurance: null,
                }),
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
              const persisted = await persistActiveGroups(draft, deliveryGroups);
              if (persisted === null) return null;
              draft = persisted;
              rememberDeliveryMethods(draft?.deliveryGroups, uiSession);
            } catch {
              // La UI seguirá mostrando advertencia si aplica.
            }
          }
          if (isStale()) return null;
        }
      }

      if (isStale()) return null;

      const step =
        getCheckoutStep() ??
        (typeof draft?.checkoutStep === "number"
          ? (draft.checkoutStep as CheckoutStep)
          : null);

      const evaluatedDraft = withActiveDeliveryGroups(draft, products) ?? draft;
      const evaluatedSession = products?.length
        ? pruneCheckoutUiSession(uiSession, products)
        : uiSession;

      const next = evaluateDeliveryReconfigState(products, {
        draft: evaluatedDraft,
        checkoutStep: step,
        checkoutMode: checkoutModeRef.current,
        uiSession: evaluatedSession,
      });

      // Snapshot al día solo si ya no hay pendientes (evita “olvidar” grupos nuevos).
      if (!next.needsWarning && products?.length) {
        writeCheckoutSnapshot(toCheckoutSnapshot(products));
      }

      lastResultRef.current = next;
      setState((prev) => (sameReconfigState(prev, next) ? prev : next));
      return next;
    } catch {
      if (isStale()) return null;
      const fallback: DeliveryReconfigState = {
        needsWarning: false,
        unconfiguredKeys: [],
        invalidShippingKeys: [],
        shippingWarningMessage: null,
        checkoutStep:
          getCheckoutStep() ?? CheckoutStep.CONFIRMAR_PRODUCTOS,
        isPastDeliveryStep: false,
      };
      lastResultRef.current = fallback;
      setState((prev) => (sameReconfigState(prev, fallback) ? prev : fallback));
      return fallback;
    }
  };

  useEffect(() => {
    const onEval = (next: DeliveryReconfigState) => {
      lastResultRef.current = next;
      setState((prev) => (sameReconfigState(prev, next) ? prev : next));
    };
    deliveryEvalListeners.add(onEval);
    return () => {
      deliveryEvalListeners.delete(onEval);
    };
  }, []);

  const refresh = useCallback(
    (productsOverride?: ProductI[]): Promise<DeliveryReconfigState> => {
      const seq = claimDeliveryEval();
      const products =
        productsOverride !== undefined
          ? productsOverride
          : (productsToShowRef.current ?? undefined);

      const run = deliveryEvalChain.then(async () => {
        if (!isDeliveryEvalCurrent(seq)) return null;
        const value = await runRefreshRef.current(
          products,
          () => !isDeliveryEvalCurrent(seq),
        );
        if (value && isDeliveryEvalCurrent(seq)) {
          publishDeliveryEval(seq, value);
        }
        return value;
      });

      deliveryEvalChain = run.then(
        () => undefined,
        () => undefined,
      );

      return run.then(async (value) => {
        if (value && isDeliveryEvalCurrent(seq)) return value;

        let spins = 0;
        while (deliveryEvalAppliedSeq !== deliveryEvalSeq && spins < 10) {
          spins += 1;
          const pending = deliveryEvalChain;
          await pending;
          if (
            pending === deliveryEvalChain &&
            deliveryEvalAppliedSeq !== deliveryEvalSeq
          ) {
            break;
          }
        }

        return deliveryEvalResult ?? lastResultRef.current;
      });
    },
    [],
  );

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
