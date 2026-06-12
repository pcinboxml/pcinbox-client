"use client";

import { useMediaQuery } from "@mui/material";
import { useTheContext } from "../services/globalContext";
import GridResumen from "./gridResumen";
import useStorage from "../services/useStorage";
import { useCallback, useEffect, useState } from "react";
import useService from "../services/useService";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import FormFactura from "../components/formFactura/FormFactura";
import { runPostPaymentCleanup } from "../utils/postPaymentCleanup";

const useResumen = () => {
  const [loadingCreateOrder, setLoadingCreateOrder] = useState<boolean>(false);
  const { setDataModal } = useTheContext();
  const [selectedFactura, setSelectedFactura] = useState<boolean>(false);
  const [billingData, setBillingData] = useState<Record<string, unknown> | null>(
    null,
  );

  const isSmallScreen = useMediaQuery("(max-width: 1250px)", {
    noSsr: true,
  });

  const { requestGet, productsToShow, onRouterLink, requestPost } = useService();

  const { progressPay2, clearCheckoutState } = useStorage();
  const { requestPostPagos } = usePasarelaDePagos();

  const { columns, rows, totalPagar } = GridResumen({
    isSmallScreen,
  });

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
    await runPostPaymentCleanup({
      dataCart: productsToShow || [],
      requestPost,
      clearCheckoutState,
    });
  };

  const handleCreateOrder = async () => {
    const hasBilling = await ensureBillingForInvoice();
    if (!hasBilling) return;

    if (progressPay2?.pay?.name == "mercadopago") {
      try {
        setLoadingCreateOrder(true);

        const resp = await requestPostPagos(
          {
            userId: Number(localStorage.getItem("idUser")),
            dataPurchase: progressPay2?.dataPurchase,
            dataProduct: productsToShow,
            requiredFactura: selectedFactura,
            storeId: progressPay2?.meta?.storeIdDico,
          },
          "/mercadopago/preferencePago",
        );

        if (resp.status == 200) {
          await clearCartAfterOrderPlaced();
          window.location.href = resp.data.data.init_point;
        }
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
            dataPurchase: progressPay2?.dataPurchase,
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
        }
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
    loadingCreateOrder,
    columns,
    rows,
    totalPagar,
    selectedFactura,
    handleCreateOrder,
    handleSelectedFactura,
  };
};

export default useResumen;
