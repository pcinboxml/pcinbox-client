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
  const { getDraft } = useCheckoutDraft();
  const { checkoutMode } = useStorage();

  const warnedSignatureRef = useRef<string | null>(null);
  const lastRunKeyRef = useRef<string>("");

  const getDraftRef = useRef(getDraft);
  const onRouterLinkRef = useRef(onRouterLink);
  const setDataModalRef = useRef(setDataModal);
  const productsToShowRef = useRef(productsToShow);
  getDraftRef.current = getDraft;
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

    const enforceGuard = async () => {
      try {
        let step = getCheckoutStep();
        let draft = null;

        if (hasToken && hasAuthToken() && !isSessionExpiredHandled()) {
          try {
            draft = await getDraftRef.current();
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

        // Paso guardado más atrás que la ruta actual → regresar.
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

        const products = productsToShowRef.current;
        if (
          !products?.length ||
          getCheckoutMode() !== "cart" ||
          checkoutMode !== "cart"
        ) {
          return;
        }

        // En opciones-entrega el usuario configura; no interrumpir con modal.
        // En confirma-productos la página ya valida al continuar.
        if (
          requiredStep === CheckoutStep.OPCIONES_ENTREGA ||
          requiredStep === CheckoutStep.CONFIRMAR_PRODUCTOS
        ) {
          return;
        }

        if (cancelled) return;

        // Forma de pago / resumen: avisar si hay CUALQUIER bloque nuevo
        // (hardware u otro proveedor/sucursal) sin entrega configurada.
        const reconfig = evaluateDeliveryReconfigState(products, {
          draft,
          checkoutStep: resolvedStep,
          checkoutMode,
        });

        if (!reconfig.needsWarning) {
          warnedSignatureRef.current = null;
          return;
        }

        const signature = buildReconfigWarningSignature(reconfig);
        if (warnedSignatureRef.current === signature) {
          return;
        }
        warnedSignatureRef.current = signature;

        setDataModalRef.current({
          isOpen: true,
          type: "info",
          title: "Configuración de entrega requerida",
          message:
            reconfig.shippingWarningMessage ||
            "Agregaste productos de otro proveedor o sucursal sin opción de entrega. Configura la entrega de esos productos antes de continuar.",
          showActions: true,
          onConfirm: () => {
            setDataModalRef.current((prev) => ({ ...prev, isOpen: false }));
            try {
              if (products?.length) {
                writeCheckoutSnapshot(toCheckoutSnapshot(products));
              }
              setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);
              onRouterLinkRef.current(
                checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA],
              );
            } catch {
              // no-op
            }
          },
          onClose: () => {
            setDataModalRef.current((prev) => ({ ...prev, isOpen: false }));
          },
        });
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
