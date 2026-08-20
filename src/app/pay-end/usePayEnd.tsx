"use client";

import { useState } from "react";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";

const usePayEnd = () => {
  const { requestPostPagos, requestGetPagos } = usePasarelaDePagos();
  const [dataOrderCash, setDataOrderCash] = useState<any | null>(null);
  const [loadingOrderCash, setLoadingOrderCash] = useState(false);
  const [orderCashError, setOrderCashError] = useState("");
  const [loadingDownloadBar, setLoadingDownloadBar] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState("");

  const handleGetOrderCash = async (idTransaction: any, idOrder: any) => {
    setLoadingOrderCash(true);
    setOrderCashError("");
    try {
      const resp = await requestPostPagos(
        {
          idTransaction,
          idOrder,
          idUser: localStorage.getItem("idUser"),
        },
        "/openpay/getDataOrderOpenPay",
      );

      if (resp.status == 200) {
        const data = await resp.data;
        setDataOrderCash(data.data.data);
      } else {
        setDataOrderCash(null);
        setOrderCashError(
          "No encontramos la información de este pago. Intenta de nuevo.",
        );
      }
    } catch {
      setDataOrderCash(null);
      setOrderCashError(
        "No pudimos cargar el comprobante. Revisa tu conexión e intenta de nuevo.",
      );
    } finally {
      setLoadingOrderCash(false);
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

  const handleDownloadBar = async (valueBar: string) => {
    const barcodeValue = String(valueBar ?? "").trim();
    if (!barcodeValue) return;

    let link: HTMLAnchorElement | null = null;
    let objectUrl: string | null = null;

    try {
      setLoadingDownloadBar(true);
      const resp = await requestGetPagos(
        `/codeOxxo/downloadCodeBar/${encodeURIComponent(barcodeValue)}`,
        true,
      );

      objectUrl = window.URL.createObjectURL(
        new Blob([resp.data], { type: "image/png" }),
      );

      link = document.createElement("a");
      link.href = objectUrl;
      link.setAttribute("download", `barcode-${barcodeValue}.png`);
      document.body.appendChild(link);
      link.click();
    } catch (error) {
      console.error("Error al descargar el código de barras:", error);
      setActionFeedback("No se pudo descargar el código de barras. Intenta de nuevo.");
    } finally {
      if (link?.parentNode) {
        link.parentNode.removeChild(link);
      }
      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
      setLoadingDownloadBar(false);
    }
  };

  const handleCopy = (idOrder: string) => {
    navigator.clipboard
      .writeText(idOrder)
      .then(() => {
        setActionFeedback("Referencia copiada.");
      })
      .catch(() => {
        setActionFeedback("No se pudo copiar la referencia. Intenta de nuevo.");
      });
  };

  return {
    handleGetOrderCash,
    formatDate,
    handleDownloadBar,
    handleCopy,
    dataOrderCash,
    loadingOrderCash,
    orderCashError,
    loadingDownloadBar,
    actionFeedback,
  };
};

export default usePayEnd;
