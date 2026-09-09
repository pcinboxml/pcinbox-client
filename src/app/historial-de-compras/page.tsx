"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import style from "./historial-de-compras.module.css";
import sharedStyles from "../result-search-category/result-search-category.module.css";
import useHistorialDeCompras, {
  canCancelOrder,
  formatPaymentMethod,
  getOrderTotal,
  isOrderCancelled,
} from "./useHistorialCompras";
import { Alert } from "@mui/material";
import useService from "../services/useService";
import EmptyState from "../components/emptyState/EmptyState";
import { MdAutorenew, MdLocationOn, MdFilterList } from "react-icons/md";
import {
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  Info,
  Landmark,
  Mail,
  MapPin,
  Package,
  Store,
  Truck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import useShipmentStatusSocket from "../hooks/useShipmentStatusSocket";
import { useTheContext } from "../services/globalContext";
import { applyShipmentStatusToHistory } from "../utils/shipmentStatusUpdates";
import type { ShipmentStatusPayload } from "../utils/shipmentStatusBus";
import PaginationComponent from "../components/pagination/PaginationComponent";
import {
  canViewOrderDetails,
  formatShipmentMethodLabel,
  isDigitalShippingMethod,
  shouldShowShipmentTracking,
} from "../utils/orderDetailHelpers";
import { getHistoryOrderCostBreakdown } from "../utils/orderCostBreakdown";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import DateFilterInput from "@/app/components/dateFilterInput/DateFilterInput";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";
import { useRouter } from "next/navigation";
import {
  LIST_RESULTS_HEADER_ID,
} from "../utils/scrollUtils";
import { useScrollOnPaginationChange } from "../components/pagination/useScrollOnPaginationChange";
import { useListQuerySession } from "../hooks/useListQuerySession";
import {
  formatShipStatusChangedAt,
  shipStatusChangedAtLabel,
} from "../utils/shipStatusChangedAt";

function HistoryPaginationBar({
  count,
  page,
  onChange,
}: {
  count: number;
  page: number;
  onChange: (event: React.ChangeEvent<unknown>, value: number) => void;
}) {
  if (count <= 1) return null;

  return (
    <div className={style.paginationBar}>
      <PaginationComponent count={count} page={page} onChange={onChange} />
    </div>
  );
}

function ClampText({
  children,
  className,
  lines = 2,
}: {
  children: ReactNode;
  className?: string;
  lines?: number;
}) {
  const textRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canToggle, setCanToggle] = useState(false);

  const measureOverflow = useCallback(() => {
    const el = textRef.current;
    if (!el || expanded) return;
    setCanToggle(el.scrollHeight > el.clientHeight + 1);
  }, [expanded]);

  useLayoutEffect(() => {
    measureOverflow();
    const el = textRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureOverflow());
    observer.observe(el);
    return () => observer.disconnect();
  }, [measureOverflow, children]);

  return (
    <div>
      <div
        ref={textRef}
        className={`${className || ""} ${expanded ? style.clampOpen : style.clampClosed}`.trim()}
        style={
          expanded
            ? undefined
            : ({ WebkitLineClamp: lines, lineClamp: lines } as CSSProperties)
        }
      >
        {children}
      </div>
      {canToggle || expanded ? (
        <button
          type="button"
          className={style.clampToggle}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? "Ver menos" : "Ver más"}
        </button>
      ) : null}
    </div>
  );
}

function normalizeShipmentStatus(status?: string | null): string {
  return String(status ?? "procesando").trim().toLowerCase();
}

function getShipmentStatusLabel(status?: string | null): string {
  const value = normalizeShipmentStatus(status);
  const labels: Record<string, string> = {
    procesando: "En preparación",
    enviado: "En camino",
    entregado: "Entregado",
    disponible: "Listo para recoger",
    cancelado: "Cancelado",
    completada: "Completado",
    completado: "Completado",
  };
  return labels[value] ?? value;
}

function getShipmentStatusConfig(status?: string | null): {
  label: string;
  className: string;
  Icon: LucideIcon;
} {
  const value = normalizeShipmentStatus(status);
  const label = getShipmentStatusLabel(value);

  if (value === "cancelado") {
    return { label, className: style.statusCancelled, Icon: XCircle };
  }
  if (value === "enviado") {
    return { label, className: style.statusShipped, Icon: Truck };
  }
  if (value === "disponible") {
    return { label, className: style.statusReady, Icon: Store };
  }
  if (
    value === "entregado" ||
    value === "completada" ||
    value === "completado"
  ) {
    return { label, className: style.statusDelivered, Icon: CheckCircle2 };
  }
  // procesando y estados desconocidos → preparación
  return { label, className: style.statusProcessing, Icon: Clock3 };
}

function ShipmentStatusBadge({ status }: { status?: string | null }) {
  const { label, className, Icon } = getShipmentStatusConfig(status);
  return (
    <span className={`${style.status} ${className}`} title={label}>
      <Icon
        size={13}
        strokeWidth={2.4}
        aria-hidden
        className={style.statusIcon}
      />
      {label}
    </span>
  );
}


function getTrackingUrl(shippingMethod?: string | null): string {
  return String(shippingMethod ?? "").toLowerCase() === "estafeta"
    ? "https://www.estafeta.com/rastrear-envio?rastreo=true"
    : "https://drenvio.com/es-MX/paqueterias/rastreo/paquetexpress";
}

function HistoryShop() {
  const { isAuthenticated } = useAuthGuard();
  useListQuerySession();
  const {
    dataHistoryCompras,
    initDataHistory,
    dataFilter,
    showModal,
    showUbicationStore,
    updateFilter,
    searchInput,
    handleSearchInputChange,
    clearFilters,
    hasActiveFilters,
    setDataHistoryCompras,
    loading,
    isSearching,
    errorMsg,
    page,
    totalPages,
    totalItems,
    handleChangePage,
    getCancelRefundNotice,
  } = useHistorialDeCompras();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const { formatCurrency, onRouterLink } = useService();
  const router = useRouter();
  const { hasToken } = useTheContext();
  useScrollOnPaginationChange(page);

  useEffect(() => {
    if (isAuthenticated === true && hasToken) {
      initDataHistory();
    }
  }, [isAuthenticated, hasToken]);

  useEffect(() => {
    setAccountEmail(localStorage.getItem("email") || "");
  }, []);

  const handleShipmentStatusChange = useCallback(
    (data: ShipmentStatusPayload) => {
      setDataHistoryCompras((prev) => applyShipmentStatusToHistory(prev, data));
    },
    [setDataHistoryCompras],
  );

  useShipmentStatusSocket(handleShipmentStatusChange);

  if (isAuthenticated === null) {
    return (
      <div className={style.loadingState}>
        <MdAutorenew size={28} className="the-spinner" />
        <span>Verificando sesión...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  const renderOrderCard = (historyCompra: (typeof dataHistoryCompras)[0]) => {
    const cancelled = isOrderCancelled(historyCompra);
    const costBreakdown = getHistoryOrderCostBreakdown(historyCompra);
    const refundNotice = cancelled
      ? getCancelRefundNotice(historyCompra.payment_method)
      : null;
    const RefundIcon =
      refundNotice?.tone === "card"
        ? CreditCard
        : refundNotice?.tone === "branch"
          ? Landmark
          : refundNotice?.tone === "cash"
            ? Wallet
            : Info;

    const refundToneClass =
      refundNotice?.tone === "card"
        ? style.refundCallout_card
        : refundNotice?.tone === "branch"
          ? style.refundCallout_branch
          : refundNotice?.tone === "cash"
            ? style.refundCallout_cash
            : style.refundCallout_default;

    return (
      <article className={style.orderCard} key={historyCompra.idOrder}>
        <div className={style.orderHeader}>
          <div className={style.orderHeaderTop}>
            <div>
              <div className={style.orderNumber}>
                Orden #{historyCompra.idOrder}
                <span className={style.orderBadge}>
                  {historyCompra.products?.length || 0} producto
                  {(historyCompra.products?.length || 0) !== 1 ? "s" : ""}
                </span>
              </div>
              <div className={style.orderDate}>
                Compra realizada el{" "}
                {new Date(historyCompra?.createdAt).toLocaleString("es-MX", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </div>
              <div className={style.paymentBadge}>
                {formatPaymentMethod(historyCompra.payment_method)}
              </div>
            </div>

            <div className={style.contentHeaderCard}>
              {!cancelled && canCancelOrder(historyCompra) ? (
                <button
                  type="button"
                  onClick={() => showModal(historyCompra)}
                  className={style.cancelBtn}
                >
                  Cancelar compra
                </button>
              ) : null}

              <div className={style.orderTotal}>
                Total: {formatCurrency(costBreakdown.grandTotal)}
              </div>
              {(costBreakdown.shippingTotal > 0 ||
                costBreakdown.insuranceTotal > 0) && (
                  <div className={style.orderCostBreakdown}>
                    {costBreakdown.shippingTotal > 0 ? (
                      <span>
                        Costo Envío: {formatCurrency(costBreakdown.shippingTotal)}
                      </span>
                    ) : null}
                    {costBreakdown.insuranceTotal > 0 ? (
                      <span>
                        Costo Seguro: {formatCurrency(costBreakdown.insuranceTotal)}
                      </span>
                    ) : null}
                  </div>
                )}
            </div>
          </div>

          {refundNotice ? (
            <aside
              className={`${style.refundCallout} ${refundToneClass}`}
              role="status"
              aria-label={refundNotice.title}
            >
              <span className={style.refundCalloutIcon} aria-hidden>
                <RefundIcon size={18} strokeWidth={2.25} />
              </span>
              <div className={style.refundCalloutBody}>
                <strong className={style.refundCalloutTitle}>
                  {refundNotice.title}
                </strong>
                <p className={style.refundCalloutText}>{refundNotice.message}</p>
              </div>
            </aside>
          ) : null}

          {cancelled && historyCompra.cancelReason ? (
            <aside className={style.cancelReasonCallout} role="note">
              <strong className={style.cancelReasonTitle}>
                Motivo de cancelación
              </strong>
              <p className={style.cancelReasonText}>
                {historyCompra.cancelReason}
              </p>
            </aside>
          ) : null}
        </div>

        <div className={style.orderItems}>
          {(historyCompra.products || []).map((d, indexD) => {
            const address = historyCompra.products?.[indexD]?.address;
            const imageSrc =
              d?.image_url && Array.isArray(d.image_url) && d.image_url[0]
                ? d.image_url[0]
                : typeof d?.image_url === "string" && d.image_url
                  ? d.image_url
                  : "/imagen-no-encontrada.png";

            return (
              <div
                className={style.item}
                key={`${historyCompra.idOrder}-${indexD}`}
              >
                <div className={style.itemImageWrap}>
                  <ImgWithFallback
                    src={imageSrc}
                    alt={d?.name || "Producto"}
                    className={style.itemImage}
                    loading="lazy"
                  />
                </div>

                <div className={style.itemDetails}>
                  <div className={style.itemHeader}>
                    <div className={style.itemTitle}>
                      <ClampText className={style.itemName} lines={2}>
                        {d?.name || "Producto"}
                      </ClampText>
                    </div>
                    <div className={style.itemStatusWrap}>
                      <ShipmentStatusBadge status={d.statusShip} />
                      {formatShipStatusChangedAt(d.statusChangedAt) ? (
                        <span className={style.itemStatusDate}>
                          {shipStatusChangedAtLabel(d.statusShip)}:{" "}
                          {formatShipStatusChangedAt(d.statusChangedAt)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {d?.description ? (
                    <ClampText className={style.itemVariant} lines={2}>
                      {d.description}
                    </ClampText>
                  ) : null}

                  {d.statusShip === "disponible" ? (
                    <div className={`${style.infoCard} ${style.infoCardSuccess}`}>
                      <Package size={18} aria-hidden />
                      <div className={style.infoCardBody}>
                        <strong>Listo para recoger</strong>
                        <p>
                          Ya puedes recoger este producto en la sucursal
                          PCinBOX-León.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {isDigitalShippingMethod(d.shipping_method) ? (
                    <div
                      className={`${style.infoCard} ${
                        d.statusShip === "enviado" ||
                        d.statusShip === "entregado"
                          ? style.infoCardSuccess
                          : style.infoCardInfo
                      }`}
                    >
                      <Mail size={18} aria-hidden />
                      <div className={style.infoCardBody}>
                        <strong>Entrega digital</strong>
                        <p>
                          {d.statusShip === "enviado" ||
                          d.statusShip === "entregado"
                            ? `Información de licencia enviada a ${accountEmail || "tu correo"}.`
                            : d.status === "paid"
                              ? `Pago confirmado. PCinBOX enviará tu licencia a ${accountEmail || "tu correo"}.`
                              : `Al confirmar el pago, PCinBOX enviará tu licencia a ${accountEmail || "tu correo"}.`}
                        </p>
                      </div>
                    </div>
                  ) : address ? (
                    <div className={`${style.infoCard} ${style.infoCardNeutral}`}>
                      <MapPin size={18} aria-hidden />
                      <div className={style.infoCardBody}>
                        <strong>
                          {formatShipmentMethodLabel(d.shipping_method) ||
                            "Envío a domicilio"}
                        </strong>
                        <ClampText className={style.infoCardAddress} lines={3}>
                          <span>{address.street}</span>
                          <span>{address.cologne}</span>
                          <span>
                            {address.city}, {address.state}{" "}
                            {address.postalCode}
                          </span>
                          <span>{address.country}</span>
                        </ClampText>
                      </div>
                    </div>
                  ) : (
                    <div className={`${style.infoCard} ${style.infoCardNeutral}`}>
                      <MapPin size={18} aria-hidden />
                      <div className={style.infoCardBody}>
                        <strong>Recoger en sucursal</strong>
                        <p>PCinBOX-León</p>
                        <button
                          type="button"
                          onClick={() => {
                            showUbicationStore(String("PCinBOX-León"));
                          }}
                          className={style.locationLink}
                        >
                          <MdLocationOn size={16} />
                          Ver ubicación
                        </button>
                      </div>
                    </div>
                  )}

                  {d.status === "paid" &&
                  shouldShowShipmentTracking(d.statusShip) &&
                  (d.shipping_method === "paqueteexpress" ||
                    d.shipping_method === "estafeta") &&
                  d.trackingNumber ? (
                    <div className={style.trackingCard}>
                      <div className={style.trackingCardTop}>
                        <div className={style.trackingCardIcon}>
                          <Truck size={20} aria-hidden />
                        </div>
                        <div className={style.trackingCardMeta}>
                          <span className={style.trackingCarrier}>
                            {formatShipmentMethodLabel(d.shipping_method)}
                          </span>
                          <span className={style.trackingHint}>
                            Guía de rastreo
                          </span>
                        </div>
                      </div>
                      <div className={style.trackingNumberBox}>
                        {d.trackingNumber}
                      </div>
                      <a
                        href={getTrackingUrl(d.shipping_method)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={style.trackingBtn}
                      >
                        Rastrear paquete
                        <ExternalLink size={15} aria-hidden />
                      </a>
                    </div>
                  ) : null}

                  <div className={style.itemFooter}>
                    <span className={style.itemQuantityChip}>
                      Cantidad: {d.quantity}
                    </span>
                    <span className={style.itemPrice}>
                      {formatCurrency(Number(d.price) * Number(d.quantity))}
                    </span>
                  </div>

                  {(Number(d.shippingCost) > 0 ||
                    Number(d.insuranceCost) > 0) && (
                    <div className={style.costPills}>
                      {Number(d.shippingCost) > 0 ? (
                        <span className={style.costPill}>
                          Envío: {formatCurrency(Number(d.shippingCost))}
                        </span>
                      ) : null}
                      {Number(d.insuranceCost) > 0 ? (
                        <span className={style.costPill}>
                          Seguro: {formatCurrency(Number(d.insuranceCost))}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {canViewOrderDetails(historyCompra) ? (
          <div className={style.orderActions}>
            <button
              type="button"
              className={style.detailBtn}
              onMouseEnter={() =>
                router.prefetch(`/detalles-pedido/${historyCompra.idOrder}`)
              }
              onClick={() =>
                onRouterLink(`/detalles-pedido/${historyCompra.idOrder}`)
              }
            >
              Ver detalles
            </button>
          </div>
        ) : null}
      </article>
    );
  };

  return (
    <section className={style.section}>
      <div className={style.sidebarWrap}>
        <SidebarMiCuenta />
      </div>

      <div className={style.content}>
        <header id={LIST_RESULTS_HEADER_ID} className={style.pageHeader}>
          <h1 className={style.pageTitle}>Mis compras</h1>
          <p className={style.pageSubtitle}>
            Consulta el historial de tus órdenes y su estado de envío
          </p>
        </header>

        {/* --- INICIO DE BARRA MÓVIL Y OVERLAYS --- */}
        <div className={sharedStyles.mobileBottomBar} style={{ gridTemplateColumns: '1fr' }}>
          <button
            className={sharedStyles.mobileBottomBtn}
            onClick={() => setSidebarOpen(true)}
          >
            <MdFilterList size={24} />
            <span>Búsqueda avanzada y Filtros</span>
          </button>
        </div>

        <div
          className={`${sharedStyles.sidebarOverlay} ${sidebarOpen ? sharedStyles.overlayOpen : ""}`}
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={`${sharedStyles.sidebar} ${sidebarOpen ? sharedStyles.sidebarOpen : ""} ${style.hideOnDesktop}`}
        >
          <div className={sharedStyles.sidebarMobileOnlyContent}>
            <div className={sharedStyles.sidebarMobileHeader}>
              <h4 className={sharedStyles.sidebarMobileTitle}>Filtros</h4>
              <button
                className={sharedStyles.sidebarMobileCloseBtn}
                onClick={() => setSidebarOpen(false)}
              >
                <X size={24} />
              </button>
            </div>
            <div style={{ padding: 16 }}>
              {/* Contenido duplicado para móvil */}
              <div className={style.filtersGrid} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className={`${style.filterGroup} ${style.filterGroupSearch}`}>
                  <label htmlFor="searchProductMobile" className={style.filterLabel}>Buscar</label>
                  <div className={style.searchInputWrap}>
                    <input
                      id="searchProductMobile"
                      type="search"
                      className={style.filterControl}
                      placeholder="Producto o #orden..."
                      value={searchInput}
                      onChange={(e) => handleSearchInputChange(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {isSearching ? <MdAutorenew size={18} className={`${style.searchSpinner} the-spinner`} aria-hidden /> : null}
                  </div>
                </div>

                <div className={`${style.filterGroup} ${style.filterGroupStatus}`}>
                  <label htmlFor="stateMobile" className={style.filterLabel}>Estado del pedido</label>
                  <select
                    className={style.filterControl}
                    id="stateMobile"
                    value={dataFilter.status}
                    onChange={(event) => updateFilter({ status: event.target.value })}
                  >
                    <option value="allState">Todos los estados</option>
                    <option value="entregado">Entregado</option>
                    <option value="enviado">Enviado</option>
                    <option value="procesando">Procesando</option>
                    <option value="cancelado">Cancelado</option>
                    <option value="disponible">Disponible</option>
                  </select>
                </div>

                <div className={`${style.filterGroup} ${style.filterGroupPeriod}`}>
                  <span className={style.filterLabel}>Período</span>
                  <div className={style.dateRange}>
                    <DateFilterInput
                      className={style.filterControl}
                      aria-label="Fecha desde"
                      value={dataFilter.startDate || ""}
                      onChange={(value) => updateFilter({ startDate: value })}
                    />
                    <span className={style.dateSeparator} aria-hidden="true">a</span>
                    <DateFilterInput
                      className={style.filterControl}
                      aria-label="Fecha hasta"
                      value={dataFilter.endDate || ""}
                      onChange={(value) => updateFilter({ endDate: value })}
                    />
                  </div>
                </div>

                {hasActiveFilters ? (
                  <button type="button" className={style.clearFiltersBtn} style={{ marginTop: 16 }} onClick={clearFilters}>
                    Limpiar filtros
                  </button>
                ) : null}

                <button
                  type="button"
                  style={{ width: "100%", padding: "12px", background: "#BB3D4B", color: "white", borderRadius: "8px", marginTop: "8px", fontWeight: "bold" }}
                  onClick={() => setSidebarOpen(false)}
                >
                  Aplicar
                </button>
              </div>
            </div>
          </div>
        </aside>
        {/* --- FIN DE BARRA MÓVIL Y OVERLAYS --- */}

        <div className={`${style.filtersCard} ${style.desktopOnlyFilters}`}>
          <div className={style.filtersHeader}>
            <h2 className={style.filtersTitle}>Búsqueda avanzada</h2>
            {hasActiveFilters ? (
              <button
                type="button"
                className={style.clearFiltersBtn}
                onClick={clearFilters}
              >
                Limpiar filtros
              </button>
            ) : null}
          </div>

          <div className={style.filtersGrid}>
            <div className={`${style.filterGroup} ${style.filterGroupStatus}`}>
              <label htmlFor="state" className={style.filterLabel}>
                Estado del pedido
              </label>
              <select
                className={style.filterControl}
                id="state"
                value={dataFilter.status}
                onChange={(event) => {
                  updateFilter({ status: event.target.value });
                }}
              >
                <option value="allState">Todos los estados</option>
                <option value="entregado">Entregado</option>
                <option value="enviado">Enviado</option>
                <option value="procesando">Procesando</option>
                <option value="cancelado">Cancelado</option>
                <option value="disponible">Disponible</option>
              </select>
            </div>

            <div className={`${style.filterGroup} ${style.filterGroupPeriod}`}>
              <span className={style.filterLabel}>Período</span>
              <div className={style.dateRange}>
                <DateFilterInput
                  className={style.filterControl}
                  aria-label="Fecha desde"
                  value={dataFilter.startDate || ""}
                  onChange={(value) => updateFilter({ startDate: value })}
                />
                <span className={style.dateSeparator} aria-hidden="true">
                  a
                </span>
                <DateFilterInput
                  className={style.filterControl}
                  aria-label="Fecha hasta"
                  value={dataFilter.endDate || ""}
                  onChange={(value) => updateFilter({ endDate: value })}
                />
              </div>
            </div>

            <div className={`${style.filterGroup} ${style.filterGroupSearch}`}>
              <label htmlFor="searchProduct" className={style.filterLabel}>
                Buscar
              </label>
              <div className={style.searchInputWrap}>
                <input
                  id="searchProduct"
                  type="search"
                  className={style.filterControl}
                  placeholder="Producto, #orden o guía de rastreo..."
                  value={searchInput}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
                {isSearching ? (
                  <MdAutorenew
                    size={18}
                    className={`${style.searchSpinner} the-spinner`}
                    aria-hidden
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {errorMsg ? (
          <Alert
            severity="error"
            sx={{ borderRadius: "12px", mb: 2 }}
            data-cy="historial-compras-list-error"
            action={
              <button
                type="button"
                data-cy="historial-compras-list-retry"
                onClick={() => initDataHistory()}
                style={{
                  background: "#bb3d4b",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  padding: "6px 12px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Reintentar
              </button>
            }
          >
            {errorMsg}
          </Alert>
        ) : null}

        {!loading && !errorMsg && totalItems > 0 ? (
          <p className={style.resultsMeta}>
            Mostrando página {page} de {totalPages} · {totalItems} compra
            {totalItems !== 1 ? "s" : ""} en total
          </p>
        ) : null}

        <HistoryPaginationBar
          count={totalPages}
          page={page}
          onChange={handleChangePage}
        />

        <div className={style.orderList}>
          {loading ? (
            <div className={style.loadingState}>
              <MdAutorenew size={28} className="the-spinner" />
              <span>Cargando compras...</span>
            </div>
          ) : errorMsg ? null : dataHistoryCompras.length > 0 ? (
            <>
              {isSearching ? (
                <p className={style.searchingHint}>Actualizando resultados...</p>
              ) : null}
              {dataHistoryCompras.map(renderOrderCard)}
            </>
          ) : (
            <EmptyState
              title="No hay compras para mostrar"
              description={
                hasActiveFilters
                  ? "Prueba con otros filtros o limpia la búsqueda."
                  : "Realiza tu primera compra en PCInbox."
              }
              icon={hasActiveFilters ? "search" : "orders"}
            />
          )}
        </div>

        <HistoryPaginationBar
          count={totalPages}
          page={page}
          onChange={handleChangePage}
        />
      </div>
    </section>
  );
};

export default HistoryShop;
