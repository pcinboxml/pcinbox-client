"use client";

import { useMediaQuery } from "@mui/material";
import { useTheContext } from "../services/globalContext";
import GridResumen from "./gridResumen";
import useStorage from "../services/useStorage";
import { useCallback, useEffect, useState } from "react";
import useService from "../services/useService";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import FormFactura from "../components/formFactura/FormFactura";
import useCheckoutValidate from "../hooks/useCheckoutValidate";
import useCheckoutDeliveryValidate from "../hooks/useCheckoutDeliveryValidate";
import { getApiDataPurchase } from "../utils/checkoutPersistence";
import { markCheckoutPendingPayment } from "../utils/checkoutStorage";
import {
  detectCartSnapshotChanges,
  normalizeProductsSnapshot,
} from "../utils/checkoutValidation";
import { CHECKOUT_STORAGE_KEYS, safeParseJson } from "../utils/checkoutStorage";
import { CheckoutStep, checkoutRoutes } from "../components/timeline/checkoutSteps";

const useResumen = (productSubtotal = 0) => {
  const [loadingCreateOrder, setLoadingCreateOrder] = useState<boolean>(false);
  const { setDataModal } = useTheContext();
  const [selectedFactura, setSelectedFactura] = useState<boolean>(false);
  const [billingData, setBillingData] = useState<Record<string, unknown> | null>(
    null,
  );

  const isSmallScreen = useMediaQuery("(max-width: 1250px)", {
    noSsr: true,
  });

  const { requestGet, productsToShow, onRouterLink } = useService();

  const { progressPay2 } = useStorage();
  const { requestPostPagos } = usePasarelaDePagos();
  const { columns, rows, totalPagar } = GridResumen({
    isSmallScreen,
    productSubtotal,
  });

  const { validateCheckout, validating } = useCheckoutValidate();
  const { validateDelivery } = useCheckoutDeliveryValidate();

  const loadBillingData = useCallback(async () => {
    try {
      const resp = await requestGet("/billing/getBillingByUser");
      if (resp.status === 200 && resp.data?.data?.data) {
        setBillingData(resp.data.data.data);
        return resp.data.data.data;
      }
      setBillingData(null);
      return null;
    } catch {
      setBillingData(null);
      return null;
    }
  }, [requestGet]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  const ensureBillingForInvoice = async (): Promise<boolean> => {
    if (!selectedFactura) return true;

    if (billingData) return true;

    const billing = await loadBillingData();
    if (billing) return true;

    setDataModal({
      isOpen: true,
      showActions: false,
      message: <FormFactura />,
      title: "Registro de facturación",
      type: "info",
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
        setSelectedFactura(false);
      },
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
    return false;
  };

  const clearCartAfterOrderPlaced = async () => {
    markCheckoutPendingPayment();
  };

  const handleCreateOrder = async () => {
    const hasBilling = await ensureBillingForInvoice();
    if (!hasBilling) return;

    if (!productsToShow?.length || !progressPay2?.dataPurchase) {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Checkout incompleto",
        message: "Faltan productos u opciones de entrega. Regresa al paso anterior.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
        },
      });
      return;
    }

    const snapshot = safeParseJson(
      localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT),
      [],
    );
    const cartChanged = detectCartSnapshotChanges(
      snapshot,
      normalizeProductsSnapshot(productsToShow),
    );

    if (cartChanged) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Carrito modificado",
        message:
          "Agregaste o quitaste productos. Configura de nuevo las opciones de entrega antes de pagar.",
        confirmLabel: "Ir a entrega",
        cancelLabel: "Cerrar",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          localStorage.setItem(
            CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,
            String(CheckoutStep.OPCIONES_ENTREGA),
          );
          onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
        },
      });
      return;
    }

    const apiDataPurchase = getApiDataPurchase(
      progressPay2.dataPurchase as Record<string, unknown>,
    );

    const deliveryCheck = await validateDelivery(
      productsToShow,
      apiDataPurchase,
    );

    if (!deliveryCheck.valid) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Entrega incompleta",
        message: deliveryCheck.issues.map((i) => `• ${i.message}`).join("\n"),
        confirmLabel: "Configurar entrega",
        cancelLabel: "Cerrar",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          localStorage.setItem(
            CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,
            String(CheckoutStep.OPCIONES_ENTREGA),
          );
          onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
        },
      });
      return;
    }

    const validation = await validateCheckout(
      productsToShow,
      apiDataPurchase,
    );

    if (!validation.valid) {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "No se puede continuar",
        message:
          "Algunos productos no tienen stock disponible o la cotización cambió. Revisa tu carrito e intenta de nuevo.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          onRouterLink("/confirma-productos");
        },
      });
      return;
    }

    if (progressPay2?.pay?.name == "mercadopago") {
      try {
        setLoadingCreateOrder(true);

        const resp = await requestPostPagos(
          {
            userId: Number(localStorage.getItem("idUser")),
            dataPurchase: apiDataPurchase,
            dataProduct: productsToShow,
            requiredFactura: selectedFactura,
            storeId: progressPay2?.meta?.storeIdDico,
          },
          "/mercadopago/preferencePago",
        );

        if (resp.status == 200) {
          await clearCartAfterOrderPlaced();
          window.location.href = resp.data.data.init_point;
          return;
        }
        setLoadingCreateOrder(false);
      } catch (error) {
        setLoadingCreateOrder(false);
      }
    } else if (!progressPay2?.pay?.name) {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Método de pago",
        message:
          "No hay un método de pago seleccionado. Regresa a forma de pago y elige Mercado Pago u OpenPay.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          onRouterLink("/forma-de-pago");
        },
      });
    } else if (progressPay2?.pay?.name == "openpay") {
      try {
        setLoadingCreateOrder(true);
        const resp = await requestPostPagos(
          {
            userId: Number(localStorage.getItem("idUser")),
            dataPurchase: apiDataPurchase,
            dataProduct: productsToShow,
            requiredFactura: selectedFactura,
            storeId: progressPay2?.meta?.storeIdDico,
          },
          "/openpay/generateLinkOpenPay",
        );
        if (resp.status == 200) {
          await clearCartAfterOrderPlaced();
          const data = resp.data;
          location.href = data.data.data.checkout_link;
          return;
        }
        setLoadingCreateOrder(false);
      } catch (error) {
        setLoadingCreateOrder(false);
      }
    }
  };

  const handleSelectedFactura = async (
    event: React.SyntheticEvent,
    checked: boolean,
  ) => {
    setSelectedFactura(checked);

    if (!checked) return;

    if (billingData) return;

    const billing = await loadBillingData();
    if (billing) return;

    setDataModal({
      isOpen: true,
      showActions: false,
      message: <FormFactura />,
      title: "Registro de facturación",
      type: "info",
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
        setSelectedFactura(false);
      },
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
        loadBillingData();
      },
    });
  };

  return {
    loadingCreateOrder: loadingCreateOrder || validating,
    columns,
    rows,
    totalPagar,
    selectedFactura,
    handleCreateOrder,
    handleSelectedFactura,
  };
};

export default useResumen;
