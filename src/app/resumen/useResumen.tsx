"use client";

import { useMediaQuery } from "@mui/material";
import { useTheContext } from "../services/globalContext";
import GridResumen from "./gridResumen";
import { useEffect, useMemo, useRef, useState } from "react";
import useService from "../services/useService";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import FormFactura from "../components/formFactura/FormFactura";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import { checkoutLineStockSignature } from "../utils/catalogLiveSync.utils";
import { blockCheckoutIfUnavailable } from "../utils/checkoutAvailability.utils";
import { markCheckoutOrderPendingCleanup } from "../utils/checkoutOrderCleanup";
import { bypassBeforeUnloadOnce } from "../hooks/useBeforeUnloadGuard";

const useResumen = () => {
  const [loadingCreateOrder, setLoadingCreateOrder] = useState<boolean>(false);
  const creatingOrderRef = useRef(false);
  const { setDataModal } = useTheContext();
  const [selectedFactura, setSelectedFactura] = useState<boolean>(false);
  const [billingData, setBillingData] = useState(null);

  const isSmallScreen = useMediaQuery("(max-width: 1250px)", {
    noSsr: true,
  });
  const isMobileCheckout = useMediaQuery("(max-width: 767px)", {
    noSsr: true,
  });

  const { requestGet, totalPrice, productsToShow } = useService();
  const { fetchSummary, summary, buildPaymentPayload, loadingSummary } = useCheckoutDraft();
  const { requestPostPagos } = usePasarelaDePagos();
  const {
    refresh: refreshDeliveryState,
    goToDeliveryOptions,
    warningMessage,
    unconfiguredKeys,
    invalidShippingKeys,
  } = useDeliveryReconfiguration();

  const { columns, rows, totalPagar } = GridResumen({
    isSmallScreen,
    productSubtotal: Number(summary?.subtotal) || totalPrice,
  });

  const productsKey = useMemo(
    () =>
      productsToShow
        ?.map((p) => checkoutLineStockSignature(p))
        .join("|") ?? "",
    [productsToShow],
  );

  useEffect(() => {
    if (!productsKey || !productsToShow?.length) return;
    void (async () => {
      try {
        await refreshDeliveryState();
        await fetchSummary(productsToShow);
      } catch {
        // fetchSummary ya traga errores de API; evitar unhandled rejection.
      }
    })();
    // Solo recargar cuando cambian los productos del checkout (productsKey).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productsKey, fetchSummary, refreshDeliveryState]);

  const costoTotalEnvio = Number(summary?.shippingTotal) || 0;

  const { costoEnvio, costoSeguro } = useMemo(() => {
    if (!summary?.dataPurchase) {
      return { costoEnvio: 0, costoSeguro: 0 };
    }

    return Object.values(summary.dataPurchase).reduce(
      (acc, item) => ({
        costoEnvio:
          acc.costoEnvio + Number(item?.costoEnvioProductByZone ?? 0),
        costoSeguro: acc.costoSeguro + Number(item?.costoSeguroEnvio ?? 0),
      }),
      { costoEnvio: 0, costoSeguro: 0 },
    );
  }, [summary?.dataPurchase]);

  const handleCreateOrder = async () => {
    if (creatingOrderRef.current || loadingCreateOrder) return;

    if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
      return;
    }

    creatingOrderRef.current = true;
    setLoadingCreateOrder(true);

    try {
      const deliveryState = await refreshDeliveryState();
      if (deliveryState.needsWarning) {
        creatingOrderRef.current = false;
        setLoadingCreateOrder(false);
        const { openDeliveryReconfigModal } = await import(
          "../utils/deliveryReconfigModal"
        );
        openDeliveryReconfigModal({
          setDataModal,
          title: "Revisa la entrega",
          message:
            deliveryState.shippingWarningMessage ??
            warningMessage ??
            "Debes actualizar la opción de entrega antes de pagar.",
          pendingGroupKeys: [
            ...(deliveryState.unconfiguredKeys ?? unconfiguredKeys),
            ...(deliveryState.invalidShippingKeys ?? invalidShippingKeys),
          ],
          onGoToDeliveryOptions: goToDeliveryOptions,
        });
        return;
      }

      const payload = await buildPaymentPayload({
        requiredFactura: selectedFactura,
        products: productsToShow ?? undefined,
      });

      if (!payload) {
        creatingOrderRef.current = false;
        setLoadingCreateOrder(false);
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Error",
          message: "No se pudo validar el checkout. Revisa entrega y pago.",
          showActions: true,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        return;
      }

      const payName = payload.pay?.name;
      const cleanDataPurchase = Object.fromEntries(
        Object.entries(payload.dataPurchase || {}).map(([key, value]: [string, any]) => [
          key,
          {
            shipping_method: value.shipping_method,
            idAddress: value.idAddress,
            wantsInsurance: value.wantsInsurance,
            seguroEnvio: value.seguroEnvio,
          },
        ])
      );

      const cleanDataProduct = (payload.dataProduct || []).map((p: any) => ({
        idProduct: p.idProduct,
        idProductExt: p.idProductExt,
        quantity: p.quantity,
        storeId: p.storeId,
        providerId: p.providerId,
      }));

      const paymentBody = {
        userId: payload.userId,
        amount: payload.amount,
        dataPurchase: cleanDataPurchase,
        dataProduct: cleanDataProduct,
        requiredFactura: payload.requiredFactura,
      };

      if (payName === "mercadopago") {
        const resp = await requestPostPagos(
          paymentBody,
          "/mercadopago/preferencePago",
        );
        const initPoint =
          resp?.data?.data?.init_point ?? resp?.data?.init_point;

        if (resp?.status === 200 && initPoint) {
          bypassBeforeUnloadOnce();
          window.location.assign(initPoint);
          return;
        }
      } else if (payName === "openpay") {
        const resp = await requestPostPagos(
          paymentBody,
          "/openpay/generateLinkOpenPay",
        );
        const checkoutLink =
          resp?.data?.data?.data?.checkout_link ??
          resp?.data?.data?.checkout_link;
        const openPayOrderId =
          resp?.data?.data?.data?.idOrder ?? resp?.data?.data?.idOrder;

        if (resp?.status === 200 && checkoutLink) {
          if (openPayOrderId != null) {
            markCheckoutOrderPendingCleanup(openPayOrderId);
          }
          bypassBeforeUnloadOnce();
          window.location.assign(checkoutLink);
          return;
        }
      } else {
        creatingOrderRef.current = false;
        setLoadingCreateOrder(false);
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Método de pago no disponible",
          message:
            payName === "tarjeta_debito_credito" ||
            payName === "transferencia" ||
            payName === "efectivo_al_recoger" ||
            payName === "tarjeta_al_recoger" ||
            payName === "efectivo"
              ? "Este método de pago no está habilitado en línea. Selecciona Mercado Pago u OpenPay."
              : "Selecciona un método de pago válido antes de confirmar la compra.",
          showActions: true,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        return;
      }

      creatingOrderRef.current = false;
      setLoadingCreateOrder(false);
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message: "No se pudo iniciar el pago. Intenta de nuevo.",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } catch {
      creatingOrderRef.current = false;
      setLoadingCreateOrder(false);
    }
  };

  const handleSelectedFactura = async (
    event: React.SyntheticEvent,
    checked: boolean,
  ) => {
    if (creatingOrderRef.current || loadingCreateOrder) return;

    setSelectedFactura(checked);

    if (billingData) {
      return;
    }

    if (checked == true) {
      try {
        const resp = await requestGet("/billing/getBillingByUser");
        if (resp.status == 200) {
          const data = resp.data;

          if (data.data.data == null) {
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
          } else {
            setBillingData(data.data.data);
          }
        }
      } catch (error) {}
    }
  };

  return {
    loadingCreateOrder,
    columns,
    rows,
    totalPrice,
    totalPagar,
    selectedFactura,
    summary,
    costoTotalEnvio,
    costoEnvio,
    costoSeguro,
    isMobileCheckout,
    handleCreateOrder,
    handleSelectedFactura,
    loadingSummary,
  };
};

export default useResumen;
