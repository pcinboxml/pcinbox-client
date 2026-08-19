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
import { X } from "lucide-react";
import useShipmentStatusSocket from "../hooks/useShipmentStatusSocket";
import { useTheContext } from "../services/globalContext";
import { applyShipmentStatusToHistory } from "../utils/shipmentStatusUpdates";
import PaginationComponent from "../components/pagination/PaginationComponent";
import {
  canViewOrderDetails,
  isDigitalShippingMethod,
  shouldShowShipmentTracking,
} from "../utils/orderDetailHelpers";
import { getHistoryOrderCostBreakdown } from "../utils/orderCostBreakdown";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import useAuthGuard from "../hooks/useAuthGuard";
import { useRouter } from "next/navigation";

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

const HistoryShop = () => {
  const { isAuthenticated } = useAuthGuard();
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
    getCancelRefundMessage
  } = useHistorialDeCompras();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const { formatCurrency, onRouterLink } = useService();
  const router = useRouter();
  const { hasToken } = useTheContext();

  useEffect(() => {
    if (isAuthenticated === true && hasToken) {
      initDataHistory();
    }
  }, [isAuthenticated, hasToken]);

  useEffect(() => {
    setAccountEmail(localStorage.getItem("email") || "");
  }, []);

  const handleShipmentStatusChange = useCallback(
    (data: { idShipment: number; idOrder: number; status: string }) => {
      setDataHistoryCompras((prev) => applyShipmentStatusToHistory(prev, data));
    },
    [setDataHistoryCompras],
  );

  useShipmentStatusSocket(handleShipmentStatusChange);

  const getStatusClass = (statusShip?: string) => {
    if (statusShip === "procesando") return style.statusProcessing;
    if (statusShip === "enviado") return style.statusShipped;
    if (statusShip === "cancelado") return style.statusCancelled;
    if (statusShip === "entregado" || statusShip === "disponible") {
      return style.statusDelivered;
    }
    return "";
  };

  if (isAuthenticated !== true) {
    return (
      <div className={style.loadingState}>
        <MdAutorenew size={28} className="the-spinner" />
        <span>Verificando sesión...</span>
      </div>
    );
  }

  const renderOrderCard = (historyCompra: (typeof dataHistoryCompras)[0]) => {
    const cancelled = isOrderCancelled(historyCompra);
    const costBreakdown = getHistoryOrderCostBreakdown(historyCompra);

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
              {cancelled ? (
                <p className={style.refundNote}>
                  {getCancelRefundMessage(historyCompra.payment_method)}
                </p>
              ) : canCancelOrder(historyCompra) ? (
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
                  <ClampText className={style.itemName} lines={2}>
                    {d?.name || "Producto"}
                  </ClampText>
                  {d?.description ? (
                    <ClampText className={style.itemVariant} lines={2}>
                      {d.description}
                    </ClampText>
                  ) : null}

                  {d.statusShip === "disponible" && (
                    <Alert severity="success" sx={{ borderRadius: "10px" }}>
                      Ya puedes recoger este producto en la sucursal PCinBOX-LEON
                    </Alert>
                  )}

                  <div className={style.itemMeta}>
                    {isDigitalShippingMethod(d.shipping_method) ? (
                      <Alert
                        severity={
                          d.statusShip === "enviado" ||
                          d.statusShip === "entregado"
                            ? "success"
                            : d.status === "paid"
                              ? "info"
                              : "warning"
                        }
                        sx={{ borderRadius: "10px", width: "100%" }}
                      >
                        <strong>Entrega digital</strong>
                        <div>
                          {d.statusShip === "enviado" ||
                          d.statusShip === "entregado"
                            ? `Información de licencia enviada a ${accountEmail || "tu correo"}.`
                            : d.status === "paid"
                              ? `Pago confirmado. El equipo PCInbox enviará la información de tu licencia a ${accountEmail || "tu correo"}.`
                              : `Cuando se confirme el pago, el equipo PCInbox enviará la información de tu licencia a ${accountEmail || "tu correo"}.`}
                        </div>
                      </Alert>
                    ) : address ? (
                      <div className={style.itemAddress}>
                        <strong>Dirección de envío:</strong>
                        <ClampText className={style.itemAddressBody} lines={2}>
                          <div>{address.street}</div>
                          <div>{address.cologne}</div>
                          <div>
                            {address.city}, {address.state} {address.postalCode}
                          </div>
                          <div>{address.country}</div>
                        </ClampText>
                      </div>
                    ) : (
                      <span className={style.pickupRow}>
                        Recoger en Sucursal PCinBOX-LEÓN
                        <button
                          type="button"
                          onClick={() => {
                            showUbicationStore(String("PCinBOX-León"));
                          }}
                          className={style.locationLink}
                        >
                          <MdLocationOn size={18} />
                          Ver ubicación
                        </button>
                      </span>
                    )}
                  </div>

                  <div className={style.itemMeta}>
                    <div className={style.itemQuantity}>
                      Cantidad: {d.quantity}
                    </div>
                    <div className={style.itemPrice}>
                      {formatCurrency(Number(d.price) * Number(d.quantity))}
                    </div>
                  </div>

                  {(Number(d.shippingCost) > 0 ||
                    Number(d.insuranceCost) > 0) && (
                      <div className={style.itemShippingCosts}>
                        {Number(d.shippingCost) > 0 ? (
                          <span>
                            Costo Envío: {formatCurrency(Number(d.shippingCost))}
                          </span>
                        ) : null}
                        {Number(d.insuranceCost) > 0 ? (
                          <span>
                            Costo Seguro: {formatCurrency(Number(d.insuranceCost))}
                          </span>
                        ) : null}
                      </div>
                    )}

                  <div className={style.itemMeta}>
                    <span
                      className={`${style.status} ${getStatusClass(d.statusShip)}`}
                    >
                      {(d?.statusShip || "procesando").toUpperCase()}
                    </span>
                  </div>

                  {d.status === "paid" &&
                    shouldShowShipmentTracking(d.statusShip) &&
                    (d.shipping_method === "paqueteexpress" ||
                      d.shipping_method === "estafeta") &&
                    d.trackingNumber && (
                      <div className={style.trackingRow}>
                        <span className={style.trackingLabel}>
                          {d.shipping_method === "estafeta"
                            ? "Estafeta"
                            : "Paquete Express"}
                        </span>
                        <span className={style.trackingNumber}>
                          {d.trackingNumber}
                        </span>
                        <a
                          href={
                            d.shipping_method === "estafeta"
                              ? "https://www.estafeta.com/rastrear-envio?rastreo=true"
                              : "https://drenvio.com/es-MX/paqueterias/rastreo/paquetexpress"
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className={style.trackingLink}
                        >
                          Dar seguimiento →
                        </a>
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
        <header className={style.pageHeader}>
          <h1 className={style.pageTitle}>Mis compras</h1>
          <p className={style.pageSubtitle}>
            Consulta el historial de tus pedidos y su estado de envío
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
                    <input
                      type="date"
                      className={style.filterControl}
                      aria-label="Fecha desde"
                      value={dataFilter.startDate || ""}
                      onChange={(e) => updateFilter({ startDate: e.target.value })}
                    />
                    <span className={style.dateSeparator} aria-hidden="true">a</span>
                    <input
                      type="date"
                      className={style.filterControl}
                      aria-label="Fecha hasta"
                      value={dataFilter.endDate || ""}
                      onChange={(e) => updateFilter({ endDate: e.target.value })}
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
                <input
                  type="date"
                  className={style.filterControl}
                  aria-label="Fecha desde"
                  value={dataFilter.startDate || ""}
                  onChange={(e) => updateFilter({ startDate: e.target.value })}
                />
                <span className={style.dateSeparator} aria-hidden="true">
                  a
                </span>
                <input
                  type="date"
                  className={style.filterControl}
                  aria-label="Fecha hasta"
                  value={dataFilter.endDate || ""}
                  onChange={(e) => updateFilter({ endDate: e.target.value })}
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
          <Alert severity="error" sx={{ borderRadius: "12px", mb: 2 }}>
            {errorMsg}
          </Alert>
        ) : null}

        {!loading && totalItems > 0 ? (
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
          ) : dataHistoryCompras.length > 0 ? (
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
