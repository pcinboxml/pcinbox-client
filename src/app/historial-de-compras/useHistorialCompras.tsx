"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import useService from "../services/useService";
import { useTheContext } from "../services/globalContext";
import {
  buildPathWithSearchParams,
  withPageParam,
} from "../utils/urlQuery";
import { requestAppScrollTop } from "../utils/scrollUtils";
import { HistoryComprasI } from "../interfaces/compras/historyCompras.interface";
import CancelledCompra from "../components/cancelledCompra/CancelledCompra";
import { Clock } from "lucide-react";
import { MdLocationOn } from "react-icons/md";
import {
  formatPaymentMethodLabel,
  getCancelRefundMessage,
  getCancelSuccessMessage,
} from "../utils/historyPaymentMessages";
import { canViewOrderDetails } from "../utils/orderDetailHelpers";
import {
  isCancellationExpiredMessage,
  isOrderWithinCancellationWindow,
  ORDER_CANCELLATION_EXPIRED_MESSAGE,
} from "../utils/orderCancellationWindow";

export { canViewOrderDetails };

export type HistoryFilterState = {
  status: string;
  startDate: string;
  endDate: string;
  searchProduct: string;
};

const DEFAULT_HISTORY_FILTERS: HistoryFilterState = {
  status: "allState",
  startDate: "",
  endDate: "",
  searchProduct: "",
};

export const HISTORY_ITEMS_PER_PAGE = 4;
const SEARCH_DEBOUNCE_MS = 350;

export function getOrderTotal(historyCompra: HistoryComprasI): number {
  if (Number.isFinite(Number(historyCompra.totalSales))) {
    return Number(historyCompra.totalSales);
  }

  return (historyCompra.products || []).reduce(
    (sum, product) =>
      sum + Number(product.price || 0) * Number(product.quantity || 1),
    0,
  );
}

export function formatPaymentMethod(method?: string): string {
  return formatPaymentMethodLabel(method);
}

export function isOrderCancelled(historyCompra: HistoryComprasI): boolean {
  return (
    historyCompra.products?.some((item) => item.statusShip === "cancelado") ??
    false
  );
}

export function canCancelOrder(historyCompra: HistoryComprasI): boolean {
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

  const syncHistoryPageToUrl = useCallback(
    (targetPage: number) => {
      const params = withPageParam(
        typeof window !== "undefined" ? window.location.search : "",
        targetPage,
      );
      router.replace(buildPathWithSearchParams(pathname, params), {
        scroll: false,
      });
    },
    [pathname, router],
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
    const pageParam =
      typeof window !== "undefined"
        ? Number(new URLSearchParams(window.location.search).get("page"))
        : 1;
    const startPage =
      Number.isFinite(pageParam) && pageParam > 1 ? pageParam : 1;
    void fetchHistory(startPage, filtersRef.current, { initial: true });
  }, [fetchHistory]);

  const applyFilters = useCallback(
    (nextFilters: HistoryFilterState, targetPage = 1) => {
      setDataFilter(nextFilters);
      setPage(targetPage);
      syncHistoryPageToUrl(targetPage);
      void fetchHistory(targetPage, nextFilters);
      requestAppScrollTop(0, { reason: "filter" });
    },
    [fetchHistory, syncHistoryPageToUrl],
  );

  const updateFilter = (patch: Partial<Omit<HistoryFilterState, "searchProduct">>) => {
    applyFilters({ ...filtersRef.current, ...patch }, 1);
  };

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    searchDebounceRef.current = setTimeout(() => {
      const nextFilters = {
        ...filtersRef.current,
        searchProduct: value.trim(),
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
    // Scroll lo maneja useScrollRestoration (clave incluye `page`).
    void fetchHistory(value, filtersRef.current);
  };

  const hasActiveFilters =
    dataFilter.status !== "allState" ||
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
      message: <CancelledCompra historyCompra={historyCompra} />,
      type: "info",
      title: "Cancelar compra",
      showActions: true,
      cancelLabel: "Cerrar",
      confirmLabel: "Cancelar compra",
      confirmLoading: false,
      compact: true,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false, confirmLoading: false }));
      },
      onConfirm: async () => {
        await handleCancelPedido(historyCompra);
      },
    });
  };

  const showUbicationStore = (storeId: string): void => {
    const horarios: { horarios: { dia: string; hora: string }[]; storeId: string }[] =
      [
        {
          storeId: "PCinBOX-SFD",
          horarios: [
            { dia: "Lunes a Viernes", hora: "9:00am a 6:30pm" },
            { dia: "Sábado", hora: "9:00am a 2:30pm" },
            { dia: "Domingo", hora: "Cerrado" },
          ],
        },
        {
          storeId: "PCinBOX-AG2D",
          horarios: [
            { dia: "Lunes a Viernes", hora: "9:00am a 7:00pm" },
            { dia: "Sábado", hora: "9:00am a 3:00pm" },
            { dia: "Domingo", hora: "Cerrado" },
          ],
        },
        {
          storeId: "PCinBOX-León",
          horarios: [
            { dia: "Lunes a Viernes", hora: "10:30am a 7:00pm" },
            { dia: "Sábado", hora: "10:30am a 3:00pm" },
            { dia: "Domingo", hora: "Cerrado" },
          ],
        },
        {
          storeId: "PCinBOX-AGD",
          horarios: [
            { dia: "Lunes a Viernes", hora: "9:00am a 6:30pm" },
            { dia: "Sábado", hora: "9:00am a 2:30pm" },
            { dia: "Domingo", hora: "Cerrado" },
          ],
        },
      ];

    setDataModal({
      isOpen: true,
      type: "info",
      title: "Ubicación de sucursal",
      showActions: false,
      message: (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            overflowX: "hidden",
            gap: "1.15rem",
            padding: "1rem 1.25rem 1.15rem",
            boxSizing: "border-box",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              Ubicación
            </p>
            <p
              style={{
                margin: 0,
                color: "#334155",
                fontWeight: 500,
                lineHeight: 1.55,
                fontSize: "0.9rem",
              }}
            >
              {(() => {
                switch (storeId) {
                  case "PCinBOX-SFD":
                    return "Carretera Panamericana #708 Condominio Santa Fe Tecno Park Jesús María, Ciudad: Aguascalientes.";
                  case "PCinBOX-AG2D":
                    return "Av. Convención de 1914 Norte #1405 Col. Arboledas, Ciudad: Aguascalientes.";
                  case "PCinBOX-AGD":
                    return "Av. Convención de 1914 Norte #201 Col. Gremial CP:20030 Aguascalientes Aguascalientes.";
                  case "PCinBOX-León":
                    return "Blvd. Juan Alonso de Torres Pte. No. 1917 Local 1 Colonia Unión Comunitaria de León C.P 37239 Ciudad de León, Guanajuato, México";
                  default:
                    return "Tienda desconocida";
                }
              })()}
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <Clock className="w-4 h-4" />
              Horarios
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
              {(
                horarios.find((itemF) => itemF.storeId === storeId)?.horarios ||
                []
              ).map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.55rem 0.75rem",
                    background: "#f8fafc",
                    borderRadius: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      color: "#334155",
                    }}
                  >
                    {item.dia}
                  </span>
                  <span
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 700,
                      color: item.hora === "Cerrado" ? "#dc2626" : "#059669",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.hora}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              let url = "";
              switch (storeId) {
                case "PCinBOX-SFD":
                  url =
                    "https://www.google.com/maps/place/CEDIS+DICOTECH/@22.0252284,-102.2861256,17z";
                  break;
                case "PCinBOX-León":
                  url =
                    "https://www.google.com/maps/place/pcinbox/@21.145074,-101.649971,17z";
                  break;
                case "PCinBOX-AG2D":
                  url =
                    "https://www.google.com/maps/place/Zegucom+c%C3%B3mputo+AGUASCALIENTES/@21.8984101,-102.3046535,17z";
                  break;
                case "PCinBOX-AGD":
                case "PCinBOX-AG":
                  url =
                    "https://www.google.com/maps/place/DICOTECH+Gremial/@21.8995775,-102.3018894,16z";
                  break;
                default:
                  url = "";
              }
              if (url) window.open(url, "_blank");
            }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              width: "100%",
              marginTop: "0.35rem",
              marginBottom: "0.15rem",
              padding: "0.85rem 1rem",
              boxSizing: "border-box",
              background: "#0f172a",
              color: "#fff",
              fontWeight: 700,
              borderRadius: 8,
              cursor: "pointer",
              border: "none",
            }}
          >
            <MdLocationOn className="w-4 h-4" />
            Ver en Google Maps
          </button>
        </div>
      ),
      children: undefined,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleCancelPedido = async (historyCompra: HistoryComprasI) => {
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

      const resp = await requestPost(
        { idOrder: historyCompra.idOrder },
        "/sales/cancelOrder",
      );

      setLoadingCancelledCompra((prev) => ({
        ...prev,
        [historyCompra?.idOrder]: false,
      }));
      setDataModal((prev) => ({ ...prev, confirmLoading: false }));

      if (resp.status == 200) {
        setDataHistoryCompras((prev) =>
          prev.map((item) => {
            if (Number(item.idOrder) === Number(historyCompra.idOrder)) {
              return {
                ...item,
                products: item.products?.map((product) => ({
                  ...product,
                  statusShip: "cancelado",
                })),
              };
            }
            return item;
          }),
        );

        setDataModal({
          isOpen: true,
          type: "success",
          message: getCancelSuccessMessage(
            historyCompra.idOrder,
            historyCompra.payment_method,
          ),
          title: "Compra cancelada",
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
    searchInput,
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
    canCancelOrder,
    isOrderCancelled,
  };
};

export default useHistorialDeCompras;
