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

export const useCheckoutGuard = (requiredStep: CheckoutStep) => {
  const router = useRouter();
  const pathname = usePathname();
  const { productsToShow, onRouterLink } = useService();
  const { setDataModal, hasToken } = useTheContext();
  const { getDraft } = useCheckoutDraft();
  const { checkoutMode } = useStorage();
  const warnedSignatureRef = useRef<string | null>(null);
  const productsKeyRef = useRef<string>("");

  const productsKey =
    productsToShow
      ?.map(
        (p) =>
          `${p.idProduct}:${p.quantity}:${p.storeId ?? ""}:${p.price ?? ""}`,
      )
      .join("|") ?? "";

  useEffect(() => {
    let cancelled = false;

    const enforceGuard = async () => {
      let step = getCheckoutStep();
      let draft = null;

      if (hasToken && hasAuthToken() && !isSessionExpiredHandled()) {
        try {
          draft = await getDraft();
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

      if (resolvedStep < requiredStep) {
        router.replace(checkoutRoutes[resolvedStep]);
        return;
      }

      if (pathname !== checkoutRoutes[requiredStep]) {
        router.replace(checkoutRoutes[requiredStep]);
        return;
      }

      if (
        !productsToShow?.length ||
        getCheckoutMode() !== "cart" ||
        checkoutMode !== "cart"
      ) {
        return;
      }

      if (requiredStep === CheckoutStep.OPCIONES_ENTREGA) {
        return;
      }

      if (cancelled) return;

      const reconfig = evaluateDeliveryReconfigState(productsToShow, {
        draft,
        checkoutStep: resolvedStep,
        checkoutMode,
      });

      if (!reconfig.needsWarning) {
        warnedSignatureRef.current = null;
        return;
      }

      const signature = reconfig.unconfiguredKeys.join("|");
      if (warnedSignatureRef.current === signature) {
        return;
      }
      warnedSignatureRef.current = signature;

      setDataModal({
        isOpen: true,
        type: "info",
        title: "Configuración de entrega requerida",
        message: reconfig.isPastDeliveryStep
          ? "Agregaste productos de otro proveedor o sucursal sin opción de entrega configurada. Debes configurar la entrega antes de continuar."
          : "Tu carrito incluye productos de otro proveedor o sucursal. Configura la opción de entrega antes de continuar.",
        showActions: true,
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          if (productsToShow?.length) {
            writeCheckoutSnapshot(toCheckoutSnapshot(productsToShow));
          }
          setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);
          onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
        },
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
    };

    if (productsKeyRef.current === productsKey && warnedSignatureRef.current) {
      return;
    }
    productsKeyRef.current = productsKey;

    void enforceGuard();

    return () => {
      cancelled = true;
    };
  }, [
    requiredStep,
    pathname,
    router,
    productsKey,
    onRouterLink,
    setDataModal,
    getDraft,
    checkoutMode,
    hasToken,
  ]);
};
