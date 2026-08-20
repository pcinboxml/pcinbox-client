"use client";

import { useState } from "react";
import useService from "../services/useService";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import { useTheContext } from "../services/globalContext";

const useMisCompras = () => {
  const { requestGet } = useService();
  const { requestPostPagos } = usePasarelaDePagos();
  const { setDataModal } = useTheContext();

  const [loadingCancelledCompra, setLoadingCancelledCompra] =
    useState<boolean>(false);

  const [listError, setListError] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [dataHistoryCompras, setDataHistoryCompras] = useState<
    {
      createdAt: string;
      description: string;
      idOrder: number;
      image_url: string[];
      name: string;
      pay_method: string;
      price: string;
      quantity: number;
      totalAmount: string;
      totalSales: number;
      userId: number;
      status: string;
    }[]
  >([]);

  const handleMisCompras = async () => {
    setListError("");
    setLoadingHistory(true);
    try {
      const resp = await requestGet("/sales/historySalesByUser");

      if (resp.status == 200) {
        const data = await resp.data;
        setDataHistoryCompras(data.data.data ?? []);
      } else {
        setDataHistoryCompras([]);
        setListError(
          "No pudimos cargar tus compras. Revisa tu conexión e intenta de nuevo.",
        );
      }
    } catch {
      setDataHistoryCompras([]);
      setListError(
        "No pudimos cargar tus compras. Revisa tu conexión e intenta de nuevo.",
      );
    } finally {
      setLoadingHistory(false);
    }
  };

  const cancelOrder = async (idOrder: number) => {
    const response = await requestPostPagos({ idOrder }, "/orders/cancelOrder");
    return response.data;
  };

  const handleCancelledCompra = async (idOrder: number) => {
    try {
      setLoadingCancelledCompra(true);
      await cancelOrder(idOrder);

      setLoadingCancelledCompra(false);
      setDataModal({
        isOpen: true,
        message: "Compra cancelada correctamente.",
        title: "Correcto",
        type: "success",
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          window.location.reload();
        },
        onClose: () => {
          window.location.reload();
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
    } catch (error: any) {
      setLoadingCancelledCompra(false);
      setDataModal({
        isOpen: true,
        message:
          error?.response?.data?.message ||
          "No se pudo cancelar la compra. Intenta desde Historial de compras.",
        title: "Error",
        type: "error",
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };

  const handleCancelledCompraInSucursal = async (idOrder: number) => {
    await handleCancelledCompra(idOrder);
  };

  return {
    dataHistoryCompras,
    listError,
    loadingHistory,
    loadingCancelledCompra,
    handleCancelledCompra,
    handleMisCompras,
    handleCancelledCompraInSucursal,
  };
};

export default useMisCompras;
