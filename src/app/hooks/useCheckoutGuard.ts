"use client";

import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  CheckoutStep,
  checkoutRoutes,
} from "./../components/timeline/checkoutSteps";
import useService from "./../services/useService";
import { useTheContext } from "../services/globalContext";
import useCheckoutDraft from "./useCheckoutDraft";
import useStorage from "../services/useStorage";
import { hasAuthToken } from "../utils/authStorage";
import {
  getCheckoutMode,
  getCheckoutStep,
  setCheckoutStep,
  toCheckoutSnapshot,
  writeCheckoutSnapshot,
} from "../utils/checkoutStorage";
import { isSessionExpiredHandled } from "../utils/authSessionGuard";
import { evaluateDeliveryReconfigState } from "./useDeliveryReconfiguration";
import { buildReconfigWarningSignature } from "../utils/deliveryReconfig.utils";
import { openDeliveryReconfigModal } from "../utils/deliveryReconfigModal";
import {
  collectPendingDeliveryKeys,
  markDeliveryReconfigPrompted,
  shouldPromptDeliveryReconfig,
  writeDeliveryReconfigFocusKeys,
} from "../utils/deliveryReconfigFocus";

function normalizePath(path: string | null | undefined): string {
  if (!path) return "";
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

export const useCheckoutGuard = (requiredStep: CheckoutStep) => {
  const router = useRouter();
  const pathname = usePathname();
  const { productsToShow, onRouterLink } = useService();
  const { setDataModal, hasToken } = useTheContext();
  const { getDraft, saveDraft } = useCheckoutDraft();
  const { checkoutMode } = useStorage();

  const warnedSignatureRef = useRef<string | null>(null);
  const lastRunKeyRef = useRef<string>("");
  const modalOpenRef = useRef(false);

  const getDraftRef = useRef(getDraft);
  const saveDraftRef = useRef(saveDraft);
  const onRouterLinkRef = useRef(onRouterLink);
  const setDataModalRef = useRef(setDataModal);
  const productsToShowRef = useRef(productsToShow);
  getDraftRef.current = getDraft;
  saveDraftRef.current = saveDraft;
  onRouterLinkRef.current = onRouterLink;
  setDataModalRef.current = setDataModal;
  productsToShowRef.current = productsToShow;

  const productsKey =
    productsToShow
      ?.map(
        (p) =>
          `${p.idProduct}:${p.quantity}:${p.storeId ?? ""}:${p.providerId ?? ""}`,
      )
      .join("|") ?? "";

  useEffect(() => {
    lastRunKeyRef.current = "";
    warnedSignatureRef.current = null;
  }, [pathname]);

  useEffect(() => {
    // Sesión aún sin confirmar (recarga): no decidir pasos/redirecciones como invitado.
    if (hasToken === null) return;
    const currentPath = normalizePath(pathname);
    const runKey = `${requiredStep}|${currentPath}|${productsKey}|${checkoutMode}|${hasToken ? 1 : 0}`;

    if (lastRunKeyRef.current === runKey) {
      return;
    }

    let cancelled = false;

    const goTo = (target: string) => {
      const normalizedTarget = normalizePath(target);
      if (!normalizedTarget || currentPath === normalizedTarget) {
        lastRunKeyRef.current = runKey;
        return false;
      }
      lastRunKeyRef.current = runKey;
      try {
        router.replace(normalizedTarget);
      } catch {
        // evita crash si el router no está listo
      }
      return true;
    };

    const goToDeliveryOptions = (pendingKeys: string[]) => {
      try {
        const products = productsToShowRef.current;
        if (products?.length) {
          writeCheckoutSnapshot(toCheckoutSnapshot(products));
        }
        writeDeliveryReconfigFocusKeys(pendingKeys);
        setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);
        if (hasToken && hasAuthToken() && !isSessionExpiredHandled()) {
          void saveDraftRef
            .current({ checkoutStep: CheckoutStep.OPCIONES_ENTREGA })
            .catch(() => {});
        }
        onRouterLinkRef.current(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
      } catch {
        // no-op
      } finally {
        modalOpenRef.current = false;
      }
    };

    const promptReconfig = (
      message: string,
      signature: string,
      pendingKeys: string[],
    ) => {
      if (modalOpenRef.current) {
        lastRunKeyRef.current = runKey;
        return;
      }
      if (
        warnedSignatureRef.current === signature ||
        !shouldPromptDeliveryReconfig(signature)
      ) {
        lastRunKeyRef.current = runKey;
        return;
      }

      warnedSignatureRef.current = signature;
      markDeliveryReconfigPrompted(signature);
      lastRunKeyRef.current = runKey;
      modalOpenRef.current = true;

      // Evita que otro guard mande a /confirma-productos mientras el modal está abierto.
      setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);

      openDeliveryReconfigModal({
        setDataModal: setDataModalRef.current,
        message,
        pendingGroupKeys: pendingKeys,
        onGoToDeliveryOptions: () => goToDeliveryOptions(pendingKeys),
      });
    };

    const enforceGuard = async () => {
      try {
        let step = getCheckoutStep();
        let draft = null;

        if (hasToken && hasAuthToken() && !isSessionExpiredHandled()) {
          try {
            draft = await getDraftRef.current({
              force:
                requiredStep === CheckoutStep.RESUMEN ||
                requiredStep === CheckoutStep.FORMA_DE_PAGO,
            });
            if (typeof draft?.checkoutStep === "number" && step == null) {
              step = draft.checkoutStep as CheckoutStep;
              setCheckoutStep(step);
            }
          } catch {
            draft = null;
          }
        }

        if (cancelled) return;

        const resolvedStep = step ?? CheckoutStep.CONFIRMAR_PRODUCTOS;
        const products = productsToShowRef.current;
        const isCartMode =
          Boolean(products?.length) &&
          getCheckoutMode() === "cart" &&
          checkoutMode === "cart";

        // En opciones-entrega el usuario configura; no interrumpir.
        if (requiredStep === CheckoutStep.OPCIONES_ENTREGA) {
          if (currentPath !== normalizePath(checkoutRoutes[requiredStep])) {
            goTo(checkoutRoutes[requiredStep]);
            return;
          }
          lastRunKeyRef.current = runKey;
          return;
        }

        const reconfig = isCartMode
          ? evaluateDeliveryReconfigState(products, {
              draft,
              // Evaluar con el step real de la ruta para detectar bloques nuevos
              // aunque el step guardado se haya reseteado a confirma.
              checkoutStep: Math.max(resolvedStep, requiredStep),
              checkoutMode,
            })
          : null;

        const pendingKeys = reconfig
          ? collectPendingDeliveryKeys(reconfig)
          : [];
        const reconfigMessage =
          reconfig?.shippingWarningMessage ||
          "Agregaste productos de otro proveedor o bodega sin opción de entrega. Configura la entrega de esos productos antes de continuar.";

        // Bloques nuevos / entrega inválida → NUNCA bounce a confirma-productos.
        // Modal solo en forma-de-pago / resumen (no al agregar ni en confirma).
        if (reconfig?.needsWarning) {
          const promptPaths = new Set([
            normalizePath(checkoutRoutes[CheckoutStep.FORMA_DE_PAGO]),
            normalizePath(checkoutRoutes[CheckoutStep.RESUMEN]),
          ]);
          if (promptPaths.has(currentPath)) {
            promptReconfig(
              reconfigMessage,
              buildReconfigWarningSignature(reconfig),
              pendingKeys,
            );
          } else {
            lastRunKeyRef.current = runKey;
          }
          return;
        }

        // Paso guardado más atrás que la ruta actual → regresar (flujo normal).
        if (resolvedStep < requiredStep) {
          goTo(checkoutRoutes[resolvedStep]);
          return;
        }

        // Asegurar que la URL coincida con el step requerido.
        if (currentPath !== normalizePath(checkoutRoutes[requiredStep])) {
          goTo(checkoutRoutes[requiredStep]);
          return;
        }

        lastRunKeyRef.current = runKey;
        warnedSignatureRef.current = null;
      } catch {
        // Nunca tumbar el checkout por un fallo del guard.
        lastRunKeyRef.current = runKey;
      }
    };

    void enforceGuard();

    return () => {
      cancelled = true;
    };
  }, [
    requiredStep,
    pathname,
    router,
    productsKey,
    checkoutMode,
    hasToken,
  ]);
};
