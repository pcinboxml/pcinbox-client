"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import useService from "../services/useService";
import { useTheContext } from "../services/globalContext";
import {
  buildPathWithSearchParams,
} from "../utils/urlQuery";
import { requestAppScrollTop } from "../utils/scrollUtils";
import { clampSearchQuery } from "../utils/searchNormalization";
import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import CancelledCompra from "../components/cancelledCompra/CancelledCompra";
import StoreLocationModalContent from "../components/modal/StoreLocationModalContent";
import {
  formatPaymentMethodLabel,
  getCancelRefundMessage,
  getCancelRefundNotice,
  getCancelSuccessMessage,
} from "../utils/historyPaymentMessages";
import { canViewOrderDetails } from "../utils/orderDetailHelpers";
import {
  isCancellationExpiredMessage,
  isOrderWithinCancellationWindow,
  ORDER_CANCELLATION_EXPIRED_MESSAGE,
} from "../utils/orderCancellationWindow";
import { getHistoryOrderCostBreakdown } from "../utils/orderCostBreakdown";

export { canViewOrderDetails };

export type HistoryFilterState = {
  status: string;
  paymentStatus: string;
  startDate: string;
  endDate: string;
  searchProduct: string;
};

export const DEFAULT_HISTORY_FILTERS: HistoryFilterState = {
  status: "allState",
  paymentStatus: "allPayment",
  startDate: "",
  endDate: "",
  searchProduct: "",
};

export const HISTORY_ITEMS_PER_PAGE = 4;
const SEARCH_DEBOUNCE_MS = 350;

export function getOrderTotal(historyCompra: HistoryComprasI): number {
  return getHistoryOrderCostBreakdown(historyCompra).grandTotal;
}

export function formatPaymentMethod(
  method?: string,
  cardLast4?: string | null,
): string {
  const base = formatPaymentMethodLabel(method);
  const digits = String(cardLast4 ?? "")
    .replace(/\D/g, "")
    .slice(-4);
  if (digits.length !== 4) return base;

  const m = String(method || "").toLowerCase();
  if (
    m === "tarjeta_de_credito" ||
    m === "tarjeta_de_debito" ||
    m === "tarjeta_sucursal" ||
    m === "mercadopago"
  ) {
    return `${base} terminada en ${digits}`;
  }
  return base;
}

export function isOrderCancelled(historyCompra: HistoryComprasI): boolean {
  const orderStatus = String(historyCompra.orderStatus || "").toLowerCase();
  if (orderStatus === "cancelled" || orderStatus === "refunded") {
    return true;
  }

  const products = historyCompra.products ?? [];
  if (products.length === 0) return false;

  // Fallback: cancelación completa a nivel de líneas (payloads sin orderStatus).
  return products.every(
    (item) => String(item.statusShip ?? "").toLowerCase() === "cancelado",
  );
}

export function canCancelOrder(historyCompra: HistoryComprasI): boolean {
  const orderStatus = String(historyCompra.orderStatus || "").toLowerCase();
  if (
    orderStatus === "payment_pending" ||
    orderStatus === "pending" ||
    orderStatus === "cancelled" ||
    orderStatus === "refunded"
  ) {
    return false;
  }

  const blocked = new Set(["entregado", "cancelado", "disponible", "enviado"]);
  const products = historyCompra.products ?? [];
  if (products.length === 0) return false;

  return !products.some((item) =>
    blocked.has(String(item.statusShip ?? "").toLowerCase()),
  );
}

const useHistorialDeCompras = () => {
  const router = useRouter();
  const pathname = usePathname();
  const [dataFilter, setDataFilter] =
    useState<HistoryFilterState>(DEFAULT_HISTORY_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const { requestPost } = useService();
  const [loadingCancelledCompra, setLoadingCancelledCompra] = useState<
    Record<number, boolean>
  >({});
  const { setDataModal } = useTheContext();
  const [dataHistoryCompras, setDataHistoryCompras] = useState<
    HistoryComprasI[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const fetchRequestIdRef = useRef(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filtersRef = useRef(dataFilter);
  filtersRef.current = dataFilter;

  const syncHistoryFiltersToUrl = useCallback(
    (targetPage: number, filters: HistoryFilterState) => {
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
      );

      if (targetPage > 1) params.set("page", String(targetPage));
      else params.delete("page");

      if (filters.status && filters.status !== "allState") {
        params.set("status", filters.status);
      } else {
        params.delete("status");
      }

      if (filters.paymentStatus && filters.paymentStatus !== "allPayment") {
        params.set("paymentStatus", filters.paymentStatus);
      } else {
        params.delete("paymentStatus");
      }

      if (filters.startDate) params.set("startDate", filters.startDate);
      else params.delete("startDate");

      if (filters.endDate) params.set("endDate", filters.endDate);
      else params.delete("endDate");

      if (filters.searchProduct.trim()) {
        params.set("search", filters.searchProduct.trim());
      } else {
        params.delete("search");
      }

      router.replace(buildPathWithSearchParams(pathname, params), {
        scroll: false,
      });
    },
    [pathname, router],
  );

  const syncHistoryPageToUrl = useCallback(
    (targetPage: number) => {
      syncHistoryFiltersToUrl(targetPage, filtersRef.current);
    },
    [syncHistoryFiltersToUrl],
  );

  const fetchHistory = useCallback(
    async (
      targetPage: number,
      filters: HistoryFilterState,
      options?: { initial?: boolean },
    ) => {
      const requestId = ++fetchRequestIdRef.current;
      const isInitialLoad = options?.initial === true;

      if (isInitialLoad) {
        setLoading(true);
      } else {
        setIsSearching(true);
      }
      setErrorMsg("");

      try {
        const resp = await requestPost(
          {
            userId: localStorage.getItem("idUser"),
            status: filters.status,
            paymentStatus: filters.paymentStatus,
            startDate: filters.startDate,
            endDate: filters.endDate,
            searchProduct: filters.searchProduct.trim(),
            page: targetPage,
            limit: HISTORY_ITEMS_PER_PAGE,
          },
          "/sales/filterSales",
        );

        if (requestId !== fetchRequestIdRef.current) return;

        if (resp.status == 200) {
          const list = resp?.data?.data?.data;
          const pagination = resp?.data?.data?.pagination;
          const safeList = Array.isArray(list) ? list : [];

          setDataHistoryCompras(safeList);
          const nextPage = pagination?.page ?? targetPage;
          setPage(nextPage);
          syncHistoryPageToUrl(nextPage);
          setTotalPages(pagination?.totalPages ?? 0);
          setTotalItems(pagination?.total ?? safeList.length);
        } else {
          setDataHistoryCompras([]);
          setTotalPages(0);
          setTotalItems(0);
          setErrorMsg("No se pudo cargar tu historial de compras.");
        }
      } catch {
        if (requestId !== fetchRequestIdRef.current) return;
        setDataHistoryCompras([]);
        setTotalPages(0);
        setTotalItems(0);
        setErrorMsg("Error al cargar tu historial de compras.");
      } finally {
        if (requestId !== fetchRequestIdRef.current) return;
        if (isInitialLoad) {
          setLoading(false);
        }
        setIsSearching(false);
      }
    },
    [requestPost, syncHistoryPageToUrl],
  );

  const initDataHistory = useCallback(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    const pageParam = Number(params.get("page"));
    const startPage =
      Number.isFinite(pageParam) && pageParam > 1 ? pageParam : 1;

    const restored: HistoryFilterState = {
      status: params.get("status") || DEFAULT_HISTORY_FILTERS.status,
      paymentStatus:
        params.get("paymentStatus") || DEFAULT_HISTORY_FILTERS.paymentStatus,
      startDate: params.get("startDate") || "",
      endDate: params.get("endDate") || "",
      searchProduct: clampSearchQuery(params.get("search") || "").trim(),
    };

    setDataFilter(restored);
    filtersRef.current = restored;
    setSearchInput(restored.searchProduct);
    void fetchHistory(startPage, restored, { initial: true });
  }, [fetchHistory]);

  const applyFilters = useCallback(
    (nextFilters: HistoryFilterState, targetPage = 1) => {
      setDataFilter(nextFilters);
      filtersRef.current = nextFilters;
      setPage(targetPage);
      syncHistoryFiltersToUrl(targetPage, nextFilters);
      void fetchHistory(targetPage, nextFilters);
      requestAppScrollTop(0, { reason: "filter" });
    },
    [fetchHistory, syncHistoryFiltersToUrl],
  );

  const updateFilter = (patch: Partial<Omit<HistoryFilterState, "searchProduct">>) => {
    applyFilters({ ...filtersRef.current, ...patch }, 1);
  };

  const handleSearchInputChange = (value: string) => {
    const next = clampSearchQuery(value);
    setSearchInput(next);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    searchDebounceRef.current = setTimeout(() => {
      const nextFilters = {
        ...filtersRef.current,
        searchProduct: next.trim(),
      };
      filtersRef.current = nextFilters;
      setDataFilter(nextFilters);
      setPage(1);
      syncHistoryPageToUrl(1);
      void fetchHistory(1, nextFilters);
      requestAppScrollTop(0, { reason: "filter" });
    }, SEARCH_DEBOUNCE_MS);
  };

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  const clearFilters = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    setSearchInput("");
    applyFilters(DEFAULT_HISTORY_FILTERS, 1);
  };

  const handleChangePage = (
    _event: React.ChangeEvent<unknown>,
    value: number,
  ) => {
    setPage(value);
    syncHistoryPageToUrl(value);
    // Scroll al header: page.tsx (scrollAppToListPaginationTop), como result-search-category.
    void fetchHistory(value, filtersRef.current);
  };

  const hasActiveFilters =
    dataFilter.status !== "allState" ||
    dataFilter.paymentStatus !== "allPayment" ||
    Boolean(dataFilter.startDate) ||
    Boolean(dataFilter.endDate) ||
    Boolean(searchInput.trim());

  const showCancellationBlockedModal = (
    message: string,
    title = "No es posible cancelar",
    type: "error" | "warning" = "error",
  ) => {
    setDataModal({
      isOpen: true,
      type,
      title,
      message,
      showActions: true,
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
    });
  };

  const showModal = (historyCompra: HistoryComprasI) => {
    if (!canCancelOrder(historyCompra)) {
      showCancellationBlockedModal(
        "Esta compra ya no puede cancelarse por su estado de envío.",
      );
      return;
    }

    if (!isOrderWithinCancellationWindow(historyCompra)) {
      showCancellationBlockedModal(
        ORDER_CANCELLATION_EXPIRED_MESSAGE,
        "Plazo de cancelación vencido",
        "warning",
      );
      return;
    }

    setDataModal({
      isOpen: true,
      message: (
        <CancelledCompra
          historyCompra={historyCompra}
          onCancel={() => {
            setDataModal((prev) => ({
              ...prev,
              isOpen: false,
              confirmLoading: false,
            }));
          }}
          onConfirm={async (cancelReason) => {
            await handleCancelPedido(historyCompra, cancelReason);
          }}
        />
      ),
      type: "info",
      title: "Cancelar compra",
      showActions: false,
      compact: false,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false, confirmLoading: false }));
      },
      onConfirm: async () => {},
    });
  };


  const showUbicationStore = (storeId: string): void => {
    setDataModal({
      isOpen: true,
      type: "info",
      title: "Ubicación de sucursal",
      showActions: false,
      message: <StoreLocationModalContent storeId={storeId} />,
      children: undefined,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleCancelPedido = async (
    historyCompra: HistoryComprasI,
    cancelReason: string,
  ) => {
    try {
      setLoadingCancelledCompra((prev) => ({
        ...prev,
        [historyCompra?.idOrder]: true,
      }));
      setDataModal((prev) => ({ ...prev, confirmLoading: true }));

      if (!canCancelOrder(historyCompra)) {
        setLoadingCancelledCompra((prev) => ({
          ...prev,
          [historyCompra?.idOrder]: false,
        }));
        setDataModal((prev) => ({ ...prev, isOpen: false, confirmLoading: false }));
        showCancellationBlockedModal(
          "Esta compra ya no puede cancelarse por su estado de envío.",
        );
        return;
      }

      if (!isOrderWithinCancellationWindow(historyCompra)) {
        setLoadingCancelledCompra((prev) => ({
          ...prev,
          [historyCompra?.idOrder]: false,
        }));
        setDataModal((prev) => ({ ...prev, isOpen: false, confirmLoading: false }));
        showCancellationBlockedModal(
          ORDER_CANCELLATION_EXPIRED_MESSAGE,
          "Plazo de cancelación vencido",
          "warning",
        );
        return;
      }

      const trimmedReason = String(cancelReason || "").trim();
      if (!trimmedReason) {
        setLoadingCancelledCompra((prev) => ({
          ...prev,
          [historyCompra?.idOrder]: false,
        }));
        setDataModal((prev) => ({ ...prev, confirmLoading: false }));
        return;
      }

      const resp = await requestPost(
        { idOrder: historyCompra.idOrder, cancelReason: trimmedReason },
        "/sales/cancelOrder",
      );

      setLoadingCancelledCompra((prev) => ({
        ...prev,
        [historyCompra?.idOrder]: false,
      }));
      setDataModal((prev) => ({ ...prev, confirmLoading: false }));

      if (resp.status == 200) {
        const payload = resp.data?.data?.data ?? {};
        const refundError =
          payload.refundError != null ? String(payload.refundError) : null;

        setDataHistoryCompras((prev) =>
          prev.map((item) => {
            if (Number(item.idOrder) === Number(historyCompra.idOrder)) {
              return {
                ...item,
                cancelReason: trimmedReason,
                orderStatus: "cancelled",
                products: item.products?.map((product) => ({
                  ...product,
                  statusShip: "cancelado",
                  statusChangedAt: new Date().toISOString(),
                })),
              };
            }
            return item;
          }),
        );

        setDataModal({
          isOpen: true,
          type: refundError ? "warning" : "success",
          message: refundError
            ? `${getCancelSuccessMessage(
                historyCompra.idOrder,
                historyCompra.payment_method,
              )} El reembolso automático quedó pendiente; PCInbox lo coordinará según tu método de pago.`
            : getCancelSuccessMessage(
                historyCompra.idOrder,
                historyCompra.payment_method,
              ),
          title: refundError
            ? "Compra cancelada · reembolso pendiente"
            : "Compra cancelada",
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
          onClose: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
      }
    } catch (error: any) {
      setLoadingCancelledCompra((prev) => ({
        ...prev,
        [historyCompra?.idOrder]: false,
      }));
      setDataModal((prev) => ({ ...prev, confirmLoading: false }));

      const apiMessage = error?.response?.data?.message as string | undefined;
      const expired = isCancellationExpiredMessage(apiMessage);

      setDataModal({
        isOpen: true,
        type: expired ? "warning" : "error",
        title: expired ? "Plazo de cancelación vencido" : "Error al cancelar",
        message:
          apiMessage ||
          "No se pudo cancelar la compra. Intenta de nuevo.",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };

  return {
    dataHistoryCompras,
    loading,
    isSearching,
    errorMsg,
    loadingCancelledCompra,
    showModal,
    updateFilter,
    applyFilters,
    searchInput,
    setSearchInput,
    handleSearchInputChange,
    clearFilters,
    hasActiveFilters,
    dataFilter,
    showUbicationStore,
    setDataHistoryCompras,
    initDataHistory,
    page,
    totalPages,
    totalItems,
    handleChangePage,
    getCancelRefundMessage,
    getCancelRefundNotice,
    canCancelOrder,
    isOrderCancelled,
  };
};

export default useHistorialDeCompras;
