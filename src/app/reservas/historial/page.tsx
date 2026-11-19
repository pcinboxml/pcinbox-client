"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import SidebarMiCuenta from "@/app/components/sidebar-mi-cuenta/SidebarMiCuenta";
import PaginationSection from "@/app/components/pagination/PaginationSection";
import DateFilterInput from "@/app/components/dateFilterInput/DateFilterInput";
import useAuthGuard from "@/app/hooks/useAuthGuard";
import AccountLoading from "@/app/components/authGuard/AccountLoading";
import AccountAuthRequired from "@/app/components/authGuard/AccountAuthRequired";
import {
  LIST_RESULTS_HEADER_ID,
} from "@/app/utils/scrollUtils";
import {
  buildPathWithSearchParams,
} from "@/app/utils/urlQuery";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import FilterSearchField from "@/app/components/filterSearchClear/FilterSearchClear";
import {
  MdBuild,
  MdLaptop,
  MdDesktopWindows,
  MdCalendarToday,
  MdAccessTime,
  MdInfoOutline,
  MdClose,
  MdRefresh,
  MdAutorenew,
  MdSearch,
  MdFilterList,
} from "react-icons/md";
import { X } from "lucide-react";
import EmptyState from "@/app/components/emptyState/EmptyState";
import style from "./historial-reservas.module.css";
import sharedStyles from "@/app/result-search-category/result-search-category.module.css";
import { useListQuerySession } from "@/app/hooks/useListQuerySession";
import HalloweenAccent from "@/app/components/halloweenDecor/HalloweenAccent";
import BodyPortal from "@/app/components/bodyPortal/BodyPortal";
import { useBodyClass } from "@/app/hooks/useBodyClass";

const RESERVATIONS_PAGE_SIZE = 5;
const LIST_ANCHOR_ID = "reservas-historial-list";

interface Reservation {
  idReserva: string;
  reference: string;
  service: string;
  deviceType: "PC" | "Laptop";
  brand: string;
  model: string;
  description: string;
  date: string;
  time: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: string;
  cancelReason?: string;
  statusReason?: string;
  createdAt: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const getStatusConfig = (status: string) => {
  switch (status) {
    case "cancelled":
      return {
        label: "Cancelada",
        className: style.statusCancelled,
        cardClassName: style.cardCancelled,
        headerClassName: style.headerCancelled,
      };
    case "completed":
      return {
        label: "Completada",
        className: style.statusCompleted,
        cardClassName: style.cardCompleted,
        headerClassName: style.headerCompleted,
      };
    case "in_process":
      return {
        label: "En proceso",
        className: style.statusInProcess,
        cardClassName: style.cardInProcess,
        headerClassName: style.headerInProcess,
      };
    case "pending":
    default:
      return {
        label: "Pendiente",
        className: style.statusPending,
        cardClassName: style.cardPending,
        headerClassName: style.headerPending,
      };
  }
};

export default function BookingHistoryPage() {
  useListQuerySession();
  const { isAuthenticated } = useAuthGuard();
  const router = useRouter();
  const pathname = usePathname();
  const { requestGet, requestPost, onRouterLink } = useService();
  const { setDataModal, socketServer } = useTheContext();

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [isReady, setIsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useBodyClass("filter-drawer-open", sidebarOpen);

  /** Borrador del drawer móvil/tablet: se confirma con Aplicar. */
  type SidebarFilterDraft = {
    search: string;
    status: string;
    startDate: string;
    endDate: string;
  };
  const [filterDraft, setFilterDraft] = useState<SidebarFilterDraft | null>(
    null,
  );
  const deferFilters = filterDraft !== null;

  const cancelingRef = useRef(false);
  const fetchGenRef = useRef(0);
  const isRestoringRef = useRef(true);
  const skipSearchPageResetRef = useRef(true);

  const hasActiveFilters =
    search.trim() !== "" ||
    status !== "all" ||
    startDate !== "" ||
    endDate !== "";

  const draftHasFilters =
    deferFilters &&
    (filterDraft.search.trim() !== "" ||
      filterDraft.status !== "all" ||
      filterDraft.startDate !== "" ||
      filterDraft.endDate !== "");

  const openFilterSidebar = () => {
    setFilterDraft({ search, status, startDate, endDate });
    setSidebarOpen(true);
  };

  const closeFilterSidebar = () => {
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const applyFilterSidebar = () => {
    if (filterDraft) {
      setSearch(filterDraft.search);
      setDebouncedSearch(filterDraft.search);
      setStatus(filterDraft.status);
      setStartDate(filterDraft.startDate);
      setEndDate(filterDraft.endDate);
      setPage(1);
    }
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const totalPages = Math.max(1, Number(pagination?.totalPages) || 1);
  const totalItems = Number(pagination?.total) || 0;

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      // No resetear page en el primer run (recarga con ?page=N).
      if (skipSearchPageResetRef.current) {
        skipSearchPageResetRef.current = false;
        return;
      }
      setPage(1);
    }, 450);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pageParam = Number(params.get("page"));
    if (Number.isFinite(pageParam) && pageParam > 1) {
      setPage(Math.floor(pageParam));
    }
    const searchParam = params.get("search") || "";
    const statusParam = params.get("status") || "all";
    const startParam = params.get("startDate") || "";
    const endParam = params.get("endDate") || "";
    setSearch(clampSearchQuery(searchParam));
    setDebouncedSearch(searchParam);
    setStatus(statusParam);
    setStartDate(startParam);
    setEndDate(endParam);
    setIsReady(true);
    const timeoutId = window.setTimeout(() => {
      isRestoringRef.current = false;
    }, 120);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!isReady || isRestoringRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (page > 1) params.set("page", String(page));
    else params.delete("page");
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    else params.delete("search");
    if (status !== "all") params.set("status", status);
    else params.delete("status");
    if (startDate) params.set("startDate", startDate);
    else params.delete("startDate");
    if (endDate) params.set("endDate", endDate);
    else params.delete("endDate");
    router.replace(buildPathWithSearchParams(pathname, params), {
      scroll: false,
    });
  }, [page, debouncedSearch, status, startDate, endDate, isReady, pathname, router]);

  // Scroll al paginar: PaginationSection (useScrollOnPaginationChange).

  useEffect(() => {
    if (!socketServer || !socketServer.current) return;

    const handleSocketUpdate = (data: any) => {
      if (!data?.reference) return;
      setReservations((prev) =>
        prev.map((res) =>
          res.reference === data.reference
            ? {
                ...res,
                status: data.status,
                cancelReason:
                  data.cancelReason !== undefined
                    ? data.cancelReason
                    : res.cancelReason,
                statusReason:
                  data.statusReason !== undefined
                    ? data.statusReason
                    : res.statusReason,
              }
            : res,
        ),
      );
    };

    socketServer.current.on("reservationStatusUpdated", handleSocketUpdate);
    return () => {
      socketServer.current?.off("reservationStatusUpdated", handleSocketUpdate);
    };
  }, [socketServer]);

  const fetchHistory = async (targetPage = page) => {
    const fetchGen = ++fetchGenRef.current;
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams();
      params.append("page", String(targetPage));
      params.append("limit", String(RESERVATIONS_PAGE_SIZE));
      if (status && status !== "all") params.append("status", status);
      if (debouncedSearch.trim()) {
        params.append("search", debouncedSearch.trim());
      }
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await requestGet(
        `/reservas/getUserReservations?${params.toString()}`,
        false,
      );
      if (fetchGen !== fetchGenRef.current) return;

      if (response?.status === 200 && response.data) {
        const nextPagination = (response.data.pagination || null) as
          | Pagination
          | null;
        const rows = (response.data.data || []) as Reservation[];
        const resolvedTotalPages = Math.max(
          1,
          Number(nextPagination?.totalPages) || 1,
        );

        if (targetPage > resolvedTotalPages) {
          setPage(resolvedTotalPages);
          return;
        }

        setReservations(rows);
        setPagination(nextPagination);
        setErrorMsg("");
      } else {
        setReservations([]);
        setErrorMsg(
          "No pudimos cargar tu historial de reservas. Intenta de nuevo.",
        );
      }
    } catch {
      if (fetchGen !== fetchGenRef.current) return;
      setReservations([]);
      setErrorMsg("Error al obtener tu historial de reservas.");
    } finally {
      if (fetchGen === fetchGenRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (isAuthenticated !== true || !isReady) return;
    void fetchHistory(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status, debouncedSearch, startDate, endDate, isReady, isAuthenticated]);

  const handleChangePage = (
    _event: React.ChangeEvent<unknown>,
    value: number,
  ) => {
    if (value === page) return;
    setPage(value);
  };

  const clearFilters = () => {
    // Reset aplica de inmediato (también desde el drawer).
    setSearch("");
    setDebouncedSearch("");
    setStatus("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const confirmCancellation = async (ref: string) => {
    if (cancelingRef.current) return;
    cancelingRef.current = true;
    setErrorMsg("");
    try {
      const response = await requestPost(
        { reference: ref },
        "/reservas/cancel",
        { suppressErrorModal: true },
      );
      if (response?.status === 200) {
        setDataModal({
          isOpen: true,
          title: "Reservación Cancelada",
          message: `La reservación con referencia ${ref} ha sido cancelada exitosamente.`,
          type: "success",
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        void fetchHistory(page);
      }
    } catch (err: any) {
      setDataModal({
        isOpen: true,
        title: "Error al cancelar",
        message:
          err?.response?.data?.message ||
          "Ocurrió un error al intentar cancelar la reservación.",
        type: "error",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } finally {
      cancelingRef.current = false;
    }
  };

  const handleOpenCancel = (ref: string) => {
    setDataModal({
      isOpen: true,
      title: "¿Cancelar reservación?",
      message: (
        <span>
          Esta acción modificará el estado de tu cita de mantenimiento con
          referencia <strong className="font-mono">{ref}</strong> a
          &quot;cancelada&quot;. No se puede revertir.
        </span>
      ),
      type: "warning",
      confirmLoading: false,
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: async () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
        await confirmCancellation(ref);
      },
    });
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const localDate = new Date(
        date.getTime() + date.getTimezoneOffset() * 60000,
      );
      const day = String(localDate.getDate()).padStart(2, "0");
      const month = String(localDate.getMonth() + 1).padStart(2, "0");
      const year = localDate.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return dateStr;
    }
  };

  const formatWeekday = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const localDate = new Date(
        date.getTime() + date.getTimezoneOffset() * 60000,
      );
      return localDate.toLocaleDateString("es-MX", { weekday: "long" });
    } catch {
      return "";
    }
  };

  const renderFilters = (opts?: { mobileIds?: boolean }) => {
    const suffix = opts?.mobileIds ? "-mobile" : "";
    const useDraft = Boolean(opts?.mobileIds) && deferFilters;
    const uiSearch = useDraft ? filterDraft.search : search;
    const uiStatus = useDraft ? filterDraft.status : status;
    const uiStartDate = useDraft ? filterDraft.startDate : startDate;
    const uiEndDate = useDraft ? filterDraft.endDate : endDate;
    const showClear = useDraft ? draftHasFilters : hasActiveFilters;

    return (
      <div className={style.filtersGrid}>
        <div className={style.filterGroup}>
          <label
            className={style.filterLabel}
            htmlFor={`reservas-search${suffix}`}
          >
            Búsqueda
          </label>
          <div className={style.searchWrap}>
            <MdSearch size={18} className={style.searchIcon} />
            <FilterSearchField
              value={uiSearch}
              onClear={() => {
                if (useDraft) {
                  setFilterDraft((d) => (d ? { ...d, search: "" } : d));
                } else {
                  setSearch("");
                }
              }}
            >
            <input
              id={`reservas-search${suffix}`}
              type="search"
              placeholder="Folio, marca, modelo, servicio..."
              maxLength={SEARCH_QUERY_MAX_LENGTH}
              value={uiSearch}
              onChange={(e) => {
                const value = clampSearchQuery(e.target.value);
                if (useDraft) {
                  setFilterDraft((d) => (d ? { ...d, search: value } : d));
                } else {
                  setSearch(value);
                }
              }}
              className={`${style.filterControl} ${style.searchInput}`}
              autoComplete="off"
            />
            </FilterSearchField>
          </div>
        </div>

        <div className={style.filterGroup}>
          <label
            className={style.filterLabel}
            htmlFor={`reservas-status${suffix}`}
          >
            Estado
          </label>
          <select
            id={`reservas-status${suffix}`}
            value={uiStatus}
            onChange={(e) => {
              const value = e.target.value;
              if (useDraft) {
                setFilterDraft((d) => (d ? { ...d, status: value } : d));
              } else {
                setStatus(value);
                setPage(1);
              }
            }}
            className={style.filterControl}
          >
            <option value="all">Todos los estados</option>
            <option value="pending">Pendiente</option>
            <option value="in_process">En proceso</option>
            <option value="completed">Completado</option>
            <option value="cancelled">Cancelado</option>
          </select>
        </div>

        <div className={style.filterGroup}>
          <label
            className={style.filterLabel}
            htmlFor={`reservas-from${suffix}`}
          >
            Desde
          </label>
          <DateFilterInput
            id={`reservas-from${suffix}`}
            value={uiStartDate}
            onChange={(value) => {
              if (useDraft) {
                setFilterDraft((d) => (d ? { ...d, startDate: value } : d));
              } else {
                setStartDate(value);
                setPage(1);
              }
            }}
            className={style.filterControl}
          />
        </div>

        <div className={style.filterGroup}>
          <label className={style.filterLabel} htmlFor={`reservas-to${suffix}`}>
            Hasta
          </label>
          <DateFilterInput
            id={`reservas-to${suffix}`}
            value={uiEndDate}
            onChange={(value) => {
              if (useDraft) {
                setFilterDraft((d) => (d ? { ...d, endDate: value } : d));
              } else {
                setEndDate(value);
                setPage(1);
              }
            }}
            className={style.filterControl}
          />
        </div>

        <div className={style.filterGroup}>
          {showClear ? (
            <button
              type="button"
              className={style.clearBtn}
              onClick={clearFilters}
            >
              <MdClose size={16} />
              Limpiar
            </button>
          ) : (
            <div className={style.clearBtnSpacer} />
          )}
        </div>
      </div>
    );
  };

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  return (
    <section className={style.section}>
      <div className={style.sidebarWrap}>
        <SidebarMiCuenta />
      </div>

      <div className={style.content}>
        <header id={LIST_RESULTS_HEADER_ID} className={style.pageHeader}>
          <h1 className={style.pageTitle}>
            <span className="inline-flex items-center gap-1">
              <HalloweenAccent seed="page-historial-reservas" size="md" />
              Historial de reservas
            </span>
          </h1>
          <p className={style.pageSubtitle}>
            Consulta, reprograma o cancela tus citas de mantenimiento
          </p>
        </header>

        <div
          className={sharedStyles.mobileBottomBar}
          style={{ gridTemplateColumns: "1fr" }}
          data-list-sticky-filters
        >
          <button
            type="button"
            className={`${sharedStyles.mobileBottomBtn}${hasActiveFilters ? ` ${sharedStyles.mobileBottomBtnHasFilters}` : ""}`}
            onClick={openFilterSidebar}
            aria-label={
              hasActiveFilters ? "Filtrar (filtros activos)" : "Filtrar"
            }
          >
            <MdFilterList size={24} />
            <span>Filtrar</span>
            {hasActiveFilters ? (
              <span className={sharedStyles.filterActiveDot} aria-hidden />
            ) : null}
          </button>
        </div>

        <BodyPortal>
        {sidebarOpen ? (
          <div
            className={`${sharedStyles.sidebarOverlay} ${sharedStyles.overlayOpen}`}
            onClick={closeFilterSidebar}
          />
        ) : null}
        <aside
          className={`${sharedStyles.sidebar} ${
            sidebarOpen ? sharedStyles.sidebarOpen : ""
          } ${style.hideOnDesktop}`}
        >
          <div className={sharedStyles.sidebarMobileOnlyContent}>
            <div className={sharedStyles.sidebarMobileHeader}>
              <h4 className={sharedStyles.sidebarMobileTitle}>Filtros</h4>
              <button
                type="button"
                className={sharedStyles.sidebarMobileCloseBtn}
                onClick={closeFilterSidebar}
                aria-label="Cerrar filtros"
              >
                <X size={24} />
              </button>
            </div>
            <div className={style.mobileFiltersBody}>
              {renderFilters({ mobileIds: true })}
              <button
                type="button"
                className={style.applyFiltersBtn}
                onClick={applyFilterSidebar}
                disabled={loading}
              >
                {loading ? "Aplicando..." : "Aplicar"}
              </button>
            </div>
          </div>
        </aside>
        </BodyPortal>

        <div className={`${style.filtersCard} ${style.desktopOnlyFilters}`}>
          {renderFilters()}
        </div>

        {errorMsg ? (
          <div
            className={style.errorBanner}
            data-cy="reservas-historial-list-error"
            style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}
          >
            <MdInfoOutline size={18} />
            <span>{errorMsg}</span>
            <button
              type="button"
              data-cy="reservas-historial-list-retry"
              className={style.primaryBtn}
              onClick={() => void fetchHistory(page)}
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className={style.loadingState}>
            <MdAutorenew size={36} className="the-spinner" />
            <span>Cargando tus citas...</span>
          </div>
        ) : errorMsg ? null : reservations.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? "Sin resultados" : "No tienes reservaciones"}
            description={
              hasActiveFilters
                ? "No se encontraron reservaciones que coincidan con los filtros seleccionados."
                : "Agenda el mantenimiento de tu PC o Laptop hoy mismo en pocos pasos."
            }
            icon={hasActiveFilters ? "search" : "default"}
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  className={style.primaryBtn}
                  onClick={clearFilters}
                >
                  Limpiar filtros
                </button>
              ) : (
                <button
                  type="button"
                  className={style.primaryBtn}
                  onClick={() => onRouterLink("/reservas/mantenimiento")}
                >
                  Agendar mantenimiento
                </button>
              )
            }
          />
        ) : (
          <PaginationSection
            count={totalPages}
            page={Math.min(page, totalPages)}
            onChange={handleChangePage}
            anchorId={LIST_ANCHOR_ID}
            scrollAnchorId={LIST_RESULTS_HEADER_ID}
            suppressScroll={isRestoringRef.current}
            listClassName={style.reservationList}
          >
            {reservations.map((res) => {
              const isCancelled = res.status === "cancelled";
              const isCompleted = res.status === "completed";
              const statusConf = getStatusConfig(res.status);
              const equipmentLabel = `${res.brand}${
                res.model?.trim() ? ` ${res.model.trim()}` : ""
              }`;
              const weekday = formatWeekday(res.date);

              return (
                <article
                  key={res.idReserva}
                  className={`${style.reservationCard} ${statusConf.cardClassName}`}
                >
                  <div
                    className={`${style.cardHeader} ${statusConf.headerClassName}`}
                  >
                    <div className={style.cardHeaderLeft}>
                      <div className={style.referenceBlock}>
                        <span className={style.fieldLabel}>Folio</span>
                        <span className={style.reference}>{res.reference}</span>
                      </div>
                      <span
                        className={`${style.statusBadge} ${statusConf.className}`}
                      >
                        {statusConf.label}
                      </span>
                    </div>

                    {!isCancelled && !isCompleted ? (
                      <div className={style.actions}>
                        <button
                          type="button"
                          className={style.actionBtn}
                          onClick={() =>
                            onRouterLink(
                              `/reservas/mantenimiento?reschedule=${res.reference}`,
                            )
                          }
                        >
                          <MdRefresh size={16} />
                          Reprogramar
                        </button>
                        <button
                          type="button"
                          className={`${style.actionBtn} ${style.actionBtnDanger}`}
                          onClick={() => handleOpenCancel(res.reference)}
                        >
                          <MdClose size={16} />
                          Cancelar
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className={style.cardBody}>
                    <div className={style.fieldsGrid}>
                      <div className={style.field}>
                        <span className={style.fieldLabel}>Servicio</span>
                        <span className={style.fieldValue}>
                          <span className={style.serviceInline}>
                            {res.deviceType === "PC" ? (
                              <MdDesktopWindows className={style.serviceIcon} />
                            ) : (
                              <MdLaptop className={style.serviceIcon} />
                            )}
                            {res.service}
                          </span>
                        </span>
                      </div>

                      <div className={style.field}>
                        <span className={style.fieldLabel}>Equipo</span>
                        <span className={style.fieldValue}>{equipmentLabel}</span>
                      </div>

                      <div className={style.field}>
                        <span className={style.fieldLabel}>Tipo</span>
                        <span className={style.fieldValue}>
                          {res.deviceType === "PC" ? "PC de escritorio" : "Laptop"}
                        </span>
                      </div>

                      <div className={style.field}>
                        <span className={style.fieldLabel}>Fecha</span>
                        <span className={style.fieldValue}>
                          <span className={style.scheduleInline}>
                            <MdCalendarToday
                              size={15}
                              className={style.scheduleIcon}
                            />
                            <span>
                              {formatDate(res.date)}
                              {weekday ? (
                                <span className={style.weekdayHint}>
                                  {" "}
                                  · {weekday}
                                </span>
                              ) : null}
                            </span>
                          </span>
                        </span>
                      </div>

                      <div className={style.field}>
                        <span className={style.fieldLabel}>Hora</span>
                        <span className={style.fieldValue}>
                          <span className={style.scheduleInline}>
                            <MdAccessTime
                              size={15}
                              className={style.scheduleIcon}
                            />
                            {res.time}
                          </span>
                        </span>
                      </div>
                    </div>

                    {res.description?.trim() ? (
                      <div className={style.descriptionBlock}>
                        <span className={style.fieldLabel}>Descripción</span>
                        <p className={style.description}>{res.description}</p>
                      </div>
                    ) : null}

                    {isCancelled && (res.cancelReason || res.statusReason) ? (
                      <div className={style.cancelReasonBox}>
                        <span className={style.fieldLabel}>
                          Motivo de cancelación
                        </span>
                        <p className={style.cancelReasonText}>
                          {res.cancelReason || res.statusReason}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </PaginationSection>
        )}

        {!loading && totalItems > 0 ? (
          <p
            style={{
              marginTop: 8,
              fontSize: 13,
              color: "#6b7280",
              textAlign: "right",
            }}
          >
            {totalItems} reserva{totalItems === 1 ? "" : "s"} · página {page} de{" "}
            {totalPages}
          </p>
        ) : null}
      </div>
    </section>
  );
}
