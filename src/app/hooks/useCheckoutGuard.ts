"use client";



import { useEffect, useRef } from "react";

import { useRouter, usePathname } from "next/navigation";

import {

  CheckoutStep,

  checkoutRoutes,

} from "./../components/timeline/checkoutSteps";

import useService from "./../services/useService";

import { useTheContext } from "../services/globalContext";

import useStorage from "../services/useStorage";

import {

  CHECKOUT_STORAGE_KEYS,

  safeParseJson,

} from "../utils/checkoutStorage";

import {

  detectNewDeliveryGroups,

  hydrateStoredProductsSnapshot,

  invalidateDeliveryAfterCartChange,

  normalizeProductsSnapshot,

  parseStoredProductsSnapshot,

  type ProductSnapshot,

} from "../utils/checkoutValidation";

import { getApiDataPurchase } from "../utils/checkoutPersistence";
import useCheckoutDeliveryValidate from "./useCheckoutDeliveryValidate";



export const useCheckoutGuard = (requiredStep: CheckoutStep) => {

  const router = useRouter();

  const pathname = usePathname();

  const { productsToShow, onRouterLink } = useService();

  const { setDataModal } = useTheContext();

  const { progressPay2, resetCheckoutProgress } = useStorage();

  const { validateDelivery } = useCheckoutDeliveryValidate();

  const warnedRef = useRef<string>("");



  useEffect(() => {

    let cancelled = false;



    const runGuard = async () => {

      const step = Number(

        localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP),

      ) as CheckoutStep;



      if (step < requiredStep) {

        router.replace(checkoutRoutes[step]);

        return;

      }



      if (pathname !== checkoutRoutes[requiredStep]) {

        router.replace(checkoutRoutes[requiredStep]);

        return;

      }



      if (!productsToShow?.length) return;



      const checkoutMode = localStorage.getItem(

        CHECKOUT_STORAGE_KEYS.CHECKOUT_MODE,

      );

      const currentProducts = normalizeProductsSnapshot(productsToShow);

      const snapshotStr = localStorage.getItem(

        CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT,

      );

      let snapshotProducts = hydrateStoredProductsSnapshot(
        parseStoredProductsSnapshot(
          safeParseJson<ProductSnapshot[]>(snapshotStr, []),
        ),
        currentProducts,
      );



      if (!snapshotProducts.length && checkoutMode === "cart") {

        localStorage.setItem(

          CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT,

          JSON.stringify(currentProducts),

        );

        snapshotProducts = currentProducts;

      }



      const cartChanged =
        checkoutMode === "cart" &&
        step > CheckoutStep.OPCIONES_ENTREGA &&
        detectNewDeliveryGroups(snapshotProducts, currentProducts);



      if (cartChanged) {

        const warnKey = `cart-${JSON.stringify(currentProducts)}`;

        if (warnedRef.current === warnKey) return;

        warnedRef.current = warnKey;



        invalidateDeliveryAfterCartChange(productsToShow);

        resetCheckoutProgress();



        setDataModal({

          isOpen: true,

          type: "warning",

          title: "Carrito modificado",

          message:

            "Agregaste productos de otro proveedor o sucursal. Debes configurar las opciones de entrega para ese grupo antes de pagar.",

          showActions: true,

          confirmLabel: "Configurar entrega",

          cancelLabel: "Cerrar",

          onConfirm: () => {

            setDataModal((prev) => ({ ...prev, isOpen: false }));

            onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);

          },

          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),

        });

        return;

      }



      if (

        step >= CheckoutStep.FORMA_DE_PAGO &&

        requiredStep >= CheckoutStep.FORMA_DE_PAGO

      ) {

        const dataPurchase = getApiDataPurchase(
          ((progressPay2?.dataPurchase as Record<string, unknown>) ||
            safeParseJson<{ dataPurchase?: Record<string, unknown> }>(
              localStorage.getItem(CHECKOUT_STORAGE_KEYS.PROGRESS_PAY2),
              {},
            ).dataPurchase) as Record<string, unknown>,
        );

        const deliveryCheck = await validateDelivery(
          productsToShow,
          dataPurchase,
        );



        if (cancelled || deliveryCheck.valid) return;



        const warnKey = `delivery-${deliveryCheck.issues.map((i) => i.code + i.groupKey).join("|")}`;

        if (warnedRef.current === warnKey) return;

        warnedRef.current = warnKey;



        setDataModal({

          isOpen: true,

          type: "warning",

          title: "Entrega incompleta",

          message: [

            "Cada grupo de productos (proveedor y sucursal) necesita su propia opción de entrega:",

            ...deliveryCheck.issues.map((issue) => `• ${issue.message}`),

          ].join("\n"),

          showActions: true,

          confirmLabel: "Ir a opciones de entrega",

          cancelLabel: "Cerrar",

          onConfirm: () => {

            setDataModal((prev) => ({ ...prev, isOpen: false }));

            localStorage.setItem(

              CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,

              String(CheckoutStep.OPCIONES_ENTREGA),

            );

            onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);

          },

          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),

        });

      }

    };



    runGuard();



    return () => {

      cancelled = true;

    };

  }, [

    requiredStep,

    pathname,

    router,

    productsToShow,

    onRouterLink,

    setDataModal,

    progressPay2?.dataPurchase,

    resetCheckoutProgress,

    validateDelivery,

  ]);

};

