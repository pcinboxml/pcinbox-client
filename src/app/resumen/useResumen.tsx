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
import { getApiDataPurchase, filterDataPurchaseByGroupKeys } from "../utils/checkoutPersistence";
import { markCheckoutPendingPayment, storeMercadoPagoPendingCheckout } from "../utils/checkoutStorage";
import { resolveMercadoPagoCheckoutUrl } from "../utils/mercadopagoCheckout";
import {
  detectNewDeliveryGroups,
  hydrateStoredProductsSnapshot,
  normalizeProductsSnapshot,
  parseStoredProductsSnapshot,
} from "../utils/checkoutValidation";
import { CHECKOUT_STORAGE_KEYS, safeParseJson } from "../utils/checkoutStorage";
import { CheckoutStep, checkoutRoutes } from "../components/timeline/checkoutSteps";

const useResumen = (
  productSubtotal = 0,
  options?: {
    refetchQuote?: () => Promise<unknown>;
  },
) => {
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

    const currentProducts = normalizeProductsSnapshot(productsToShow);
    const snapshot = hydrateStoredProductsSnapshot(
      parseStoredProductsSnapshot(
        safeParseJson(
          localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_SNAPSHOT),
          [],
        ),
      ),
      currentProducts,
    );
    const cartChanged = detectNewDeliveryGroups(snapshot, currentProducts);

    if (cartChanged) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Nuevo proveedor o sucursal",
        message:
          "Agregaste productos de otro proveedor o sucursal. Configura las opciones de entrega para ese grupo antes de pagar.",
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

    const requiredGroupKeys = deliveryCheck.groups.map((group) => group.groupKey);
    const filteredDataPurchase = filterDataPurchaseByGroupKeys(
      apiDataPurchase,
      requiredGroupKeys,
    );
    const hasDicotechGroup = deliveryCheck.groups.some(
      (group) => group.providerId === 3,
    );

    if (options?.refetchQuote) {
      await options.refetchQuote();
    }

    const validation = await validateCheckout(
      productsToShow,
      filteredDataPurchase,
      { checkStock: true },
    );

    if (!validation.valid) {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "No se puede continuar",
        message:
          validation.error ||
          "Algunos productos no tienen stock disponible o la cotización cambió. Revisa tu carrito e intenta de nuevo.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }

    if (progressPay2?.pay?.name == "mercadopago") {
      try {
        setLoadingCreateOrder(true);

        const resp = await requestPostPagos(
          {
            userId: Number(localStorage.getItem("idUser")),
            dataPurchase: filteredDataPurchase,
            dataProduct: productsToShow,
            requiredFactura: selectedFactura,
            storeId: hasDicotechGroup ? progressPay2?.meta?.storeIdDico : undefined,
          },
          "/mercadopago/preferencePago",
        );

        if (resp.status == 200) {
          await clearCartAfterOrderPlaced();
          const checkoutUrl = resolveMercadoPagoCheckoutUrl(resp.data?.data);
          const preferenceId = resp.data?.data?.id;
          const pendingOrderId =
            resp.data?.data?.idOrder ??
            resp.data?.data?.metadata?.idOrder ??
            resp.data?.data?.metadata?.id_order;

          if (!checkoutUrl) {
            setDataModal({
              isOpen: true,
              type: "error",
              title: "Mercado Pago",
              message:
                "No se pudo obtener el enlace de pago. Revisa la configuración de Mercado Pago.",
              onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
            setLoadingCreateOrder(false);
            return;
          }

          if (preferenceId && pendingOrderId != null && pendingOrderId !== "") {
            storeMercadoPagoPendingCheckout(
              String(preferenceId),
              pendingOrderId,
            );
          }

          setDataModal({
            isOpen: true,
            type: "info",
            title: "Redirección a Mercado Pago",
            message:
              "En incógnito, inicia sesión con el comprador de prueba de Mercado Pago. En el checkout NO uses «Dinero en cuenta» (suele tener $0 y deja «Pagar» deshabilitado). Elige «Tarjeta de crédito» → «Otra tarjeta» y usa: Visa 4075 5597 1648 3764, CVV 123, venc. 11/30, titular APRO.",
            confirmLabel: "Continuar al pago",
            cancelLabel: "Cancelar",
            onClose: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () => {
              setDataModal((prev) => ({ ...prev, isOpen: false }));
              window.location.href = checkoutUrl;
            },
          });
          setLoadingCreateOrder(false);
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
            dataPurchase: filteredDataPurchase,
            dataProduct: productsToShow,
            requiredFactura: selectedFactura,
            storeId: hasDicotechGroup ? progressPay2?.meta?.storeIdDico : undefined,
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
