"use client";

import { GridColDef, GridRowsProp } from "@mui/x-data-grid";
import useService from "../services/useService";
import { useEffect, useState } from "react";
import { formatPaymentMethod } from "../utils/paymentMethodLabels";

interface PedidosI {
  idOrder: number;
  userId: number;
  totalSales: number;
  totalAmount: number;
  pay_method: string;
  status?: string;
  createdAt: string;
}

const useMisPedidos = () => {
  const [dataPedidos, setDataPedidos] = useState<PedidosI[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const { formatCurrency, onRouterLink, requestGet } = useService();

  const [isSmallScreen, setIsSmallScreen] = useState(false);
  const [rows, setRows] = useState<GridRowsProp>([]);

  useEffect(() => {
    const match = window.matchMedia("(max-width: 1550px)");
    setIsSmallScreen(match.matches);

    const handler = (e: MediaQueryListEvent) => {
      setIsSmallScreen(e.matches);
    };

    match.addEventListener("change", handler);

    return () => {
      match.removeEventListener("change", handler);
    };
  }, []);

  const columns: GridColDef[] = [
    {
      field: "noDePedido",
      headerName: "No. de pedido",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? 150 : undefined,
      renderCell: (params) => (
        <div className="flex justify-center items-center min-h-[100%] p-1">
          <span
            className="text-[#808080] block text-center"
            style={{ fontSize: "18px", fontWeight: "600" }}
          >
            {params.value}
          </span>
        </div>
      ),
    },
    {
      field: "fecha",
      headerName: "Fecha",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? 150 : undefined,
      renderCell: (params) => (
        <div className="flex justify-center items-center h-[100%] p-1">
          <span
            title={params.value}
            style={{ fontSize: "16px" }}
            className="text-center text-[#808080] whitespace-normal leading-snug break-words"
          >
            {params.value}
          </span>
        </div>
      ),
    },
    {
      field: "cantidad",
      headerName: "Cantidad",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? 150 : undefined,
      renderCell: (params) => (
        <div className="flex justify-center items-center h-[100%] p-1">
          <span
            className="text-[#808080] block text-center"
            style={{ fontSize: "18px", fontWeight: "600" }}
          >
            {params.value}
          </span>
        </div>
      ),
    },
    {
      field: "total",
      headerName: "Total",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? 150 : undefined,
      renderCell: (params) => (
        <div className="flex justify-center items-center h-[100%] p-1">
          <span
            className="text-[#808080] block text-center"
            style={{ fontSize: "18px", fontWeight: "600" }}
          >
            {formatCurrency(params.value)}
          </span>
        </div>
      ),
    },
    {
      field: "methodPay",
      headerName: "Metodo de pago",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? 150 : undefined,
      renderCell: (params) => (
        <div className="flex justify-center items-center h-[100%] p-1">
          <span
            title={params.value}
            style={{ fontSize: "16px" }}
            className="text-center text-[#808080] whitespace-normal leading-snug break-words"
          >
            {formatPaymentMethod(params.value)}
          </span>
        </div>
      ),
    },
    {
      field: "opciones",
      headerName: "Opciones",
      flex: isSmallScreen ? undefined : 1,
      width: isSmallScreen ? 150 : undefined,
      renderCell: (params) => (
        <div className="w-[100%] h-[100%] flex justify-center items-center p-1">
          <button
            onClick={() => onRouterLink(`/detalles-pedido/${params.id}`)}
            className="bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold text-center px-2 rounded h-[45px] flex justify-center items-center"
          >
            Detalles
          </button>
        </div>
      ),
    },
  ];

  const handleGetPedidosByUser = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const resp = await requestGet("/sales/getPedidosByUser");
      if (resp.status !== 200) {
        setDataPedidos([]);
        setRows([]);
        setErrorMsg("No se pudieron cargar tus pedidos.");
        return;
      }

      const raw = resp?.data?.data?.data;
      const pedidos: PedidosI[] = Array.isArray(raw) ? raw : [];

      setDataPedidos(pedidos);

      const dataRows = pedidos
        .filter((f) => f?.status === "paid")
        .map((pedido) => ({
          id: pedido.idOrder,
          noDePedido: pedido.idOrder,
          fecha: pedido.createdAt
            ? new Date(pedido.createdAt).toLocaleString()
            : "—",
          cantidad: pedido.totalSales ?? 0,
          methodPay: pedido.pay_method,
          total: pedido.totalAmount ?? 0,
          opciones: "",
        }));

      const uniqueRows = Array.from(
        new Map(dataRows.map((item) => [item.id, item])).values(),
      );

      setRows(uniqueRows);
    } catch {
      setDataPedidos([]);
      setRows([]);
      setErrorMsg("Error al cargar tus pedidos. Intenta de nuevo más tarde.");
    } finally {
      setLoading(false);
    }
  };

  return {
    rows,
    columns,
    dataPedidos,
    loading,
    errorMsg,
    handleGetPedidosByUser,
  };
};

export default useMisPedidos;
