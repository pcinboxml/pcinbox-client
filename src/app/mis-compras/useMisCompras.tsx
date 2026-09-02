"use client";

import { useState } from "react";
import useService from "../services/useService";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import { useTheContext } from "../services/globalContext";
import CancelledCompra from "../components/cancelledCompra/CancelledCompra";
import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";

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

  const cancelOrder = async (idOrder: number, cancelReason: string) => {
    const response = await requestPostPagos(
      { idOrder, cancelReason },
      "/orders/cancelOrder",
    );
    return response.data;
  };

  const handleCancelledCompra = async (idOrder: number) => {
    const historyCompra = {
      idOrder,
    } as HistoryComprasI;

    setDataModal({
      isOpen: true,
      type: "info",
      title: "Cancelar compra",
      showActions: false,
      compact: true,
      message: (
        <CancelledCompra
          historyCompra={historyCompra}
          onCancel={() =>
            setDataModal((prev) => ({ ...prev, isOpen: false }))
          }
          onConfirm={async (cancelReason) => {
            try {
              setLoadingCancelledCompra(true);
              await cancelOrder(idOrder, cancelReason);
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
                onConfirm: () =>
                  setDataModal((prev) => ({ ...prev, isOpen: false })),
                onClose: () =>
                  setDataModal((prev) => ({ ...prev, isOpen: false })),
              });
            }
          }}
        />
      ),
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: async () => {},
    });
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
