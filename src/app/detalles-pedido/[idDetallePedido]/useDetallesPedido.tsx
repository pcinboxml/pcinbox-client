"use client";

import { SalesByUserI } from "@/app/interfaces/compras/salesByUser.interface";
import useService from "../../services/useService";
import useShipmentStatusSocket from "../../hooks/useShipmentStatusSocket";
import { applyShipmentStatusToOrderDetail } from "../../utils/shipmentStatusUpdates";
import { useState, useCallback } from "react";

export const ORDER_SALES_PAGE_SIZE = 4;

const useDetallesPedido = () => {
  const { requestPost } = useService();

  const [dataSalesByUser, setDataSalesByUser] = useState<SalesByUserI | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);

  const handleGetSalesByUser = async (
    idOrder: string | number,
    page = 1,
    options?: { productsOnly?: boolean },
  ) => {
    if (options?.productsOnly) {
      setProductsLoading(true);
    } else {
      setLoading(true);
    }

    try {
      const resp = await requestPost(
        {
          idOrder,
          page,
          pageSize: ORDER_SALES_PAGE_SIZE,
        },
        "/sales/getSalesByUser",
      );

      if (resp.status === 200) {
        const next = resp.data?.data?.data ?? null;
        if (options?.productsOnly) {
          setDataSalesByUser((prev) =>
            prev && next
              ? {
                  ...prev,
                  sales: next.sales,
                  salesPagination: next.salesPagination,
                }
              : next,
          );
        } else {
          setDataSalesByUser(next);
        }
      } else {
        setDataSalesByUser(null);
      }
    } catch {
      setDataSalesByUser(null);
    } finally {
      setLoading(false);
      setProductsLoading(false);
    }
  };

  const handleShipmentStatusChange = useCallback(
    (data: {
      idShipment: number | null;
      idOrder: number;
      status: string;
      statusChangedAt?: string | null;
      idSale?: number | null;
    }) => {
      setDataSalesByUser((prev) => applyShipmentStatusToOrderDetail(prev, data));
    },
    [],
  );

  useShipmentStatusSocket(handleShipmentStatusChange);

  return {
    dataSalesByUser,
    loading,
    productsLoading,
    handleGetSalesByUser,
  };
};

export default useDetallesPedido;
