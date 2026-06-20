"use client";



import { useState } from "react";

import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";

import { enrichMpPaymentForDisplay, isValidMpReference, normalizePaymentForPayEnd } from "../utils/paymentHelpers";
import { readMercadoPagoPendingCheckout } from "../utils/checkoutStorage";

function buildMpPayEndFallback(
  idTransaction: string | null,
  idOrder: string | null,
  status = "approved",
) {
  if (!isValidMpReference(idOrder)) return null;

  return normalizePaymentForPayEnd(
    enrichMpPaymentForDisplay(
      {
        id: idTransaction || "",
        status,
        external_reference: idOrder,
        metadata: { idOrder: Number(idOrder), id_order: Number(idOrder) },
      },
      { orderId: idOrder },
    ),
    "mercadopago",
    idOrder,
  );
}

const usePayEnd = () => {

  const { requestPostPagos, requestGetPagos } = usePasarelaDePagos();

  const [dataOrderCash, setDataOrderCash] = useState<any | null>(null);

  const [loadingOrder, setLoadingOrder] = useState<boolean>(true);

  const [orderFetchSuccess, setOrderFetchSuccess] = useState(false);

  const [loadingDownloadBar, setLoadingDownloadBar] = useState<boolean>(false);



  const handleGetOrderCash = async (

    idTransaction: string | null,

    idOrder: string | null,

    methodPay?: string,

    preferenceId?: string | null,

  ) => {

    setLoadingOrder(true);
    setOrderFetchSuccess(false);

    const pending = readMercadoPagoPendingCheckout();
    const resolvedPreferenceId =
      preferenceId || pending.preferenceId || undefined;
    const resolvedOrderId =
      idOrder &&
      idOrder !== "undefined" &&
      idOrder !== "null" &&
      isValidMpReference(idOrder)
        ? idOrder
        : pending.orderId;

    try {
      if (!idTransaction && !resolvedOrderId) {
        setDataOrderCash(null);
        return;
      }

      if (methodPay === "mercadopago") {
        if (!idTransaction && !resolvedPreferenceId) {
          setDataOrderCash(null);
          return;
        }

        const resp = await requestPostPagos(
          {
            paymentId: idTransaction || undefined,
            preferenceId: resolvedPreferenceId,
          },
          "/mercadopago/getPaymentById",
          { silent: true },
        );

        if (resp.status === 200 && resp.data?.data?.data) {
          const raw = enrichMpPaymentForDisplay(resp.data.data.data, {
            orderId: resolvedOrderId,
            preferenceId: resolvedPreferenceId ?? null,
          });
          setDataOrderCash(
            normalizePaymentForPayEnd(raw, methodPay, resolvedOrderId),
          );
          setOrderFetchSuccess(true);
        } else if (resolvedOrderId) {
          const fallback = buildMpPayEndFallback(
            idTransaction,
            resolvedOrderId,
          );
          if (fallback) {
            setDataOrderCash(fallback);
            setOrderFetchSuccess(true);
          } else {
            setDataOrderCash(null);
          }
        } else {
          setDataOrderCash(null);
        }
        return;
      }

      const resp = await requestPostPagos(
        {
          idTransaction: idTransaction || resolvedOrderId,
          idOrder: resolvedOrderId,
          idUser: localStorage.getItem("idUser"),
        },
        "/openpay/getDataOrderOpenPay",
        { silent: true },
      );

      if (resp.status === 200 && resp.data?.data?.data) {
        const raw = resp.data.data.data;
        setDataOrderCash(
          normalizePaymentForPayEnd(raw, methodPay, resolvedOrderId),
        );
        setOrderFetchSuccess(true);
      } else {
        setDataOrderCash(null);
      }
    } catch {
      if (methodPay === "mercadopago") {
        const fallback = buildMpPayEndFallback(
          idTransaction,
          resolvedOrderId ?? idOrder,
        );
        if (fallback) {
          setDataOrderCash(fallback);
          setOrderFetchSuccess(true);
          return;
        }
      }
      setDataOrderCash(null);
    } finally {
      setLoadingOrder(false);
    }
  };



  const formatDate = (unix: number) => {

    const date = new Date(unix * 1000);

    const day = String(date.getDate()).padStart(2, "0");

    const month = String(date.getMonth() + 1).padStart(2, "0");

    const year = date.getFullYear();

    const hours = String(date.getHours()).padStart(2, "0");

    const minutes = String(date.getMinutes()).padStart(2, "0");



    return `${day}/${month}/${year} ${hours}:${minutes}`;

  };



  const handleDownloadBar = async (

    valueBar: any,

    linkRef: React.RefObject<HTMLAnchorElement | null>,

  ) => {

    if (!linkRef.current) return;



    try {

      setLoadingDownloadBar(true);

      const resp = await requestGetPagos(

        `/codeOxxo/downloadCodeBar/${valueBar}`,

        true,

      );



      const url = window.URL.createObjectURL(new Blob([resp.data]));

      const link = linkRef.current;

      link.href = url;

      link.setAttribute("download", `barcode-${valueBar}.png`);

      link.click();



      setTimeout(() => {

        window.URL.revokeObjectURL(url);

      }, 100);

    } catch (error) {

      console.error("Error al descargar el código de barras:", error);

    } finally {

      setLoadingDownloadBar(false);

    }

  };



  const handleCopy = (idOrder: string) => {

    navigator.clipboard.writeText(idOrder).catch(console.error);

  };



  return {

    handleGetOrderCash,

    formatDate,

    handleDownloadBar,

    handleCopy,

    dataOrderCash,

    loadingOrder,

    orderFetchSuccess,

    loadingDownloadBar,

  };

};



export default usePayEnd;

