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
import BodyPortal from "../components/bodyPortal/BodyPortal";
import { useBodyClass } from "../hooks/useBodyClass";
import useHistorialDeCompras, {
  canCancelOrder,
  DEFAULT_HISTORY_FILTERS,
  formatPaymentMethod,
  getOrderTotal,
  isOrderCancelled,
  type HistoryFilterState,
} from "./useHistorialCompras";
import { Alert } from "@mui/material";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "../utils/searchNormalization";
import FilterSearchField from "../components/filterSearchClear/FilterSearchClear";
import useService from "../services/useService";
import EmptyState from "../components/emptyState/EmptyState";
import { MdAutorenew, MdLocationOn, MdFilterList } from "react-icons/md";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  CreditCard,
  ExternalLink,
  Info,
  Landmark,
  Mail,
  Package,
  ShoppingCart,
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
  formatDeliveryAddressLines,
  formatShipmentMethodLabel,
  isDigitalShippingMethod,
  normalizeShippingMethod,
  shouldShowShipmentTracking,
} from "../utils/orderDetailHelpers";
import { getHistoryOrderCostBreakdown, getSaleLineTotal } from "../utils/orderCostBreakdown";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import DateFilterInput from "@/app/components/dateFilterInput/DateFilterInput";
import useAuthGuard from "../hooks/useAuthGuard";
import { getAuthProfile } from "../utils/authStorage";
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
import { formatProductDisplayName } from "../utils/productDisplayName";

const PRODUCTS_COLLAPSE_LIMIT = 3;

function ShippingMethodVisual({
  method,
  size = 18,
}: {
  method?: string | null;
  size?: number;
}) {
  const normalized = normalizeShippingMethod(method);
  if (normalized === "estafeta") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/estafeta.png"
        alt="Estafeta"
        className={style.carrierLogo}
        width={72}
        height={24}
      />
    );
  }
  if (normalized === "paqueteexpress") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/paqueteexpress.png"
        alt="Paquete Express"
        className={style.carrierLogo}
        width={88}
        height={24}
      />
    );
  }
  if (normalized === "envioleon") {
    return <ShoppingCart size={size} aria-hidden />;
  }
  if (normalized === "sucursal") {
    return <Store size={size} aria-hidden />;
  }
  if (normalized === "digital") {
    return <Mail size={size} aria-hidden />;
  }
  return <Truck size={size} aria-hidden />;
}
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
  onNavigate,
  title,
}: {
  children: ReactNode;
  className?: string;
  lines?: number;
  onNavigate?: () => void;
  title?: string;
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

  const textNode = (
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
  );

  return (
    <div>
      {onNavigate ? (
        <button
          type="button"
          className={style.itemNameBtn}
          title={title}
          onClick={onNavigate}
        >
          {textNode}
        </button>
      ) : (
        textNode
      )}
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

function normalizePaymentStatus(status?: string | null): string {
  return String(status ?? "").trim().toLowerCase();
}

function getPaymentStatusConfig(status?: string | null): {
  label: string;
  className: string;
} {
  const value = normalizePaymentStatus(status);
  if (value === "cancelled" || value === "canceled" || value === "refunded") {
    return { label: "Cancelado", className: style.paymentStatusCancelled };
  }
  if (value === "payment_pending" || value === "pending") {
    return { label: "Pendiente", className: style.paymentStatusPending };
  }
  if (value === "paid" || value === "approved") {
    return { label: "Pagado", className: style.paymentStatusPaid };
  }
  return { label: "Pago", className: style.paymentStatusPaid };
}

function PaymentStatusBadge({ status }: { status?: string | null }) {
  const { label, className } = getPaymentStatusConfig(status);
  return (
    <span className={`${style.paymentStatusBadge} ${className}`} title={label}>
      {label}
    </span>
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
    applyFilters,
    searchInput,
    setSearchInput,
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
  useBodyClass("filter-drawer-open", sidebarOpen);

  /** Borrador del drawer móvil/tablet: se confirma con Aplicar. */
  type SidebarFilterDraft = HistoryFilterState;
  const [filterDraft, setFilterDraft] = useState<SidebarFilterDraft | null>(
    null,
  );
  const deferFilters = filterDraft !== null;

  const openFilterSidebar = () => {
    setFilterDraft({
      status: dataFilter.status,
      paymentStatus: dataFilter.paymentStatus,
      startDate: dataFilter.startDate || "",
      endDate: dataFilter.endDate || "",
      searchProduct: searchInput,
    });
    setSidebarOpen(true);
  };

  const closeFilterSidebar = () => {
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const applyFilterSidebar = () => {
    if (filterDraft) {
      setSearchInput(filterDraft.searchProduct);
      applyFilters(filterDraft, 1);
    }
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const handleClearFilters = () => {
    clearFilters();
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const draftHasFilters =
    deferFilters &&
    (filterDraft.status !== DEFAULT_HISTORY_FILTERS.status ||
      filterDraft.paymentStatus !== DEFAULT_HISTORY_FILTERS.paymentStatus ||
      Boolean(filterDraft.startDate) ||
      Boolean(filterDraft.endDate) ||
      Boolean(filterDraft.searchProduct.trim()));
  const [accountEmail, setAccountEmail] = useState("");
  const [expandedOrderIds, setExpandedOrderIds] = useState<Set<number>>(
    () => new Set(),
  );
  const { formatCurrency, onRouterLink } = useService();
  const router = useRouter();
  const { hasToken } = useTheContext();
  useScrollOnPaginationChange(page);

  const toggleOrderProducts = useCallback((orderId: number) => {
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  }, []);

  useEffect(() => {
    if (isAuthenticated === true && hasToken) {
      initDataHistory();
    }
  }, [isAuthenticated, hasToken]);

  useEffect(() => {
    setAccountEmail(getAuthProfile().email || "");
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

    const products = historyCompra.products || [];
    const hasOverflow = products.length > PRODUCTS_COLLAPSE_LIMIT;
    const isProductsExpanded = expandedOrderIds.has(historyCompra.idOrder);
    const visibleProducts =
      hasOverflow && !isProductsExpanded
        ? products.slice(0, PRODUCTS_COLLAPSE_LIMIT)
        : products;
    const hiddenProductCount = products.length - PRODUCTS_COLLAPSE_LIMIT;

    return (
      <article className={style.orderCard} key={historyCompra.idOrder}>
        <div className={style.orderHeader}>
          <div className={style.orderHeaderTop}>
            <div className={style.orderInfo}>
              <div className={style.orderNumberRow}>
                <h2 className={style.orderNumber}>
                  Orden #{historyCompra.idOrder}
                </h2>
                <span className={style.orderBadge}>
                  {historyCompra.products?.length || 0} producto
                  {(historyCompra.products?.length || 0) !== 1 ? "s" : ""}
                </span>
              </div>
              <p className={style.orderDate}>
                <span className={style.orderDateLabel}>
                  {normalizePaymentStatus(historyCompra.orderStatus) ===
                    "payment_pending" ||
                  normalizePaymentStatus(historyCompra.orderStatus) ===
                    "pending"
                    ? "Orden"
                    : "Compra"}
                </span>
                {new Date(historyCompra?.createdAt).toLocaleString("es-MX", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
              <div className={style.paymentMeta}>
                <span className={style.paymentIcon} aria-hidden>
                  <CreditCard size={15} />
                </span>
                <span className={style.paymentLabel}>
                  {formatPaymentMethod(
                    historyCompra.payment_method,
                    historyCompra.cardLast4,
                  )}
                </span>
                <PaymentStatusBadge status={historyCompra.orderStatus} />
              </div>
            </div>

            <div className={style.contentHeaderCard}>
              <div className={style.orderTotalBlock}>
                <span className={style.orderTotalLabel}>
                  {normalizePaymentStatus(historyCompra.orderStatus) ===
                    "payment_pending" ||
                  normalizePaymentStatus(historyCompra.orderStatus) ===
                    "pending"
                    ? "Total a pagar"
                    : "Total"}
                </span>
                <div className={style.orderTotalValue}>
                  <p className={style.orderTotal}>
                    {formatCurrency(costBreakdown.grandTotal)}
                  </p>
                  {(costBreakdown.shippingTotal > 0 ||
                    costBreakdown.insuranceTotal > 0) && (
                    <div className={style.orderCostBreakdown}>
                      {costBreakdown.shippingTotal > 0 ? (
                        <span>
                          Envío {formatCurrency(costBreakdown.shippingTotal)}
                        </span>
                      ) : null}
                      {costBreakdown.insuranceTotal > 0 ? (
                        <span>
                          Seguro {formatCurrency(costBreakdown.insuranceTotal)}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              {!cancelled && canCancelOrder(historyCompra) ? (
                <button
                  type="button"
                  onClick={() => showModal(historyCompra)}
                  className={style.cancelBtn}
                >
                  Cancelar compra
                </button>
              ) : null}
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
          {visibleProducts.map((d, indexD) => {
            const address = d?.address ?? products[indexD]?.address;
            const imageSrc =
              d?.image_url && Array.isArray(d.image_url) && d.image_url[0]
                ? d.image_url[0]
                : typeof d?.image_url === "string" && d.image_url
                  ? d.image_url
                  : "/imagen-no-encontrada.png";
            const productName = formatProductDisplayName(d?.name);
            const shipMethod = normalizeShippingMethod(d.shipping_method);
            const isHomeCarrier =
              shipMethod === "estafeta" ||
              shipMethod === "paqueteexpress" ||
              shipMethod === "envioleon";
            const statusDate = formatShipStatusChangedAt(d.statusChangedAt);
            const addressLines = address
              ? formatDeliveryAddressLines(address)
              : null;
            const addressCityLine = address
              ? [
                  [address.city, address.state].filter(Boolean).join(", "),
                  address.postalCode ? `CP ${address.postalCode}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "";

            return (
              <div
                className={style.item}
                key={`${historyCompra.idOrder}-${indexD}`}
              >
                <div className={style.itemMain}>
                  <div className={style.itemImageWrap}>
                    <ImgWithFallback
                      src={imageSrc}
                      alt={productName}
                      className={style.itemImage}
                      loading="lazy"
                    />
                  </div>
                  <div className={style.itemHeader}>
                    <div className={style.itemTitle}>
                      <ClampText
                        className={style.itemName}
                        lines={2}
                        title={productName}
                        onNavigate={() =>
                          onRouterLink(`/detailsProduct/${d.idProduct}`)
                        }
                      >
                        {productName}
                      </ClampText>
                    </div>
                    <div className={style.itemStatusWrap}>
                      <ShipmentStatusBadge status={d.statusShip} />
                      {statusDate ? (
                        <span className={style.itemStatusDate}>
                          <span className={style.itemStatusDateLabel}>
                            {shipStatusChangedAtLabel(d.statusShip)}:
                          </span>{" "}
                          {statusDate}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className={style.itemDetails}>
                  {d.statusShip === "disponible" ? (
                    <div className={`${style.deliveryTile} ${style.deliveryTileReady}`}>
                      <span className={style.deliveryTileIcon} aria-hidden>
                        <Package size={18} />
                      </span>
                      <div className={style.deliveryTileBody}>
                        <strong>Listo para recoger</strong>
                        <p>Puedes pasar por él en PCinBOX-León.</p>
                      </div>
                    </div>
                  ) : null}

                  {isDigitalShippingMethod(d.shipping_method) ? (
                    <div
                      className={`${style.deliveryTile} ${
                        d.statusShip === "enviado" ||
                        d.statusShip === "entregado"
                          ? style.deliveryTileReady
                          : style.deliveryTileDigital
                      }`}
                    >
                      <span className={style.deliveryTileIcon} aria-hidden>
                        <Mail size={18} />
                      </span>
                      <div className={style.deliveryTileBody}>
                        <strong>Entrega digital</strong>
                        <p>
                          {d.statusShip === "enviado" ||
                          d.statusShip === "entregado"
                            ? `Licencia enviada a ${accountEmail || "tu correo"}.`
                            : d.status === "paid"
                              ? `Pago confirmado. Enviaremos la licencia a ${accountEmail || "tu correo"}.`
                              : `Al confirmar el pago, enviaremos la licencia a ${accountEmail || "tu correo"}.`}
                        </p>
                      </div>
                    </div>
                  ) : address ? (
                    <div
                      className={`${style.deliveryTile} ${style.deliveryTileAddress}`}
                    >
                      <div className={style.deliveryTileHeader}>
                        <span className={style.deliveryTileIcon} aria-hidden>
                          <ShippingMethodVisual method={d.shipping_method} />
                        </span>
                        <strong>
                          {isHomeCarrier
                            ? shipMethod === "envioleon"
                              ? "Envío León"
                              : "Envío a domicilio"
                            : formatShipmentMethodLabel(d.shipping_method) ||
                              "Envío a domicilio"}
                        </strong>
                      </div>
                      <div className={style.deliveryAddressBlock}>
                        <span className={style.deliveryAddressEyebrow}>
                          Dirección de entrega
                        </span>
                        {addressLines?.primary ? (
                          <p className={style.deliveryAddressPrimary}>
                            {addressLines.primary}
                          </p>
                        ) : null}
                        {address.cologne ? (
                          <p className={style.deliveryAddressLine}>
                            {address.cologne}
                          </p>
                        ) : null}
                        {addressCityLine ? (
                          <p className={style.deliveryAddressLine}>
                            {addressCityLine}
                          </p>
                        ) : null}
                        {address.country ? (
                          <p className={style.deliveryAddressCountry}>
                            {address.country}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className={style.deliveryTile}>
                      <span className={style.deliveryTileIcon} aria-hidden>
                        <Store size={18} />
                      </span>
                      <div className={style.deliveryTileBody}>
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
                          <ShippingMethodVisual method={d.shipping_method} />
                        </div>
                        <div className={style.trackingCardMeta}>
                          <span className={style.trackingCarrier}>
                            Guía de rastreo
                          </span>
                          <span className={style.trackingHint}>
                            {formatShipmentMethodLabel(d.shipping_method)}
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
                    <div className={style.itemMetaChips}>
                      <span className={style.itemQuantityChip}>
                        Cantidad {d.quantity}
                      </span>
                      {Number(d.shippingCost) > 0 ? (
                        <span className={style.costChip}>
                          Envío {formatCurrency(Number(d.shippingCost))}
                        </span>
                      ) : null}
                      {Number(d.insuranceCost) > 0 ? (
                        <span className={style.costChip}>
                          Seguro {formatCurrency(Number(d.insuranceCost))}
                        </span>
                      ) : null}
                    </div>
                    <span className={style.itemPrice}>
                      {formatCurrency(getSaleLineTotal(d))}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          {hasOverflow ? (
            <button
              type="button"
              className={style.productsAccordionBtn}
              onClick={() => toggleOrderProducts(historyCompra.idOrder)}
              aria-expanded={isProductsExpanded}
            >
              <span>
                {isProductsExpanded
                  ? "Ver menos productos"
                  : `Ver ${hiddenProductCount} producto${hiddenProductCount !== 1 ? "s" : ""} más`}
              </span>
              {isProductsExpanded ? (
                <ChevronUp size={20} aria-hidden />
              ) : (
                <ChevronDown size={20} aria-hidden />
              )}
            </button>
          ) : null}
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
            type="button"
            className={`${sharedStyles.mobileBottomBtn}${hasActiveFilters ? ` ${sharedStyles.mobileBottomBtnHasFilters}` : ""}`}
            onClick={openFilterSidebar}
            aria-label={
              hasActiveFilters
                ? "Búsqueda avanzada y filtros (filtros activos)"
                : "Búsqueda avanzada y filtros"
            }
          >
            <MdFilterList size={24} />
            <span>Búsqueda avanzada y Filtros</span>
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
          className={`${sharedStyles.sidebar} ${sidebarOpen ? sharedStyles.sidebarOpen : ""} ${style.hideOnDesktop}`}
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
            <div className={style.mobileFiltersScroll}>
              <div className={style.filtersGridMobile}>
                <div className={`${style.filterGroup} ${style.filterGroupSearch}`}>
                  <label htmlFor="searchProductMobile" className={style.filterLabel}>Buscar</label>
                  <div className={style.searchInputWrap}>
                    <FilterSearchField
                      value={deferFilters ? filterDraft.searchProduct : searchInput}
                      onClear={() => {
                        if (deferFilters) {
                          setFilterDraft((d) =>
                            d ? { ...d, searchProduct: "" } : d,
                          );
                        } else {
                          handleSearchInputChange("");
                        }
                      }}
                    >
                    <input
                      id="searchProductMobile"
                      type="search"
                      className={style.filterControl}
                      placeholder="Producto o #orden..."
                      maxLength={SEARCH_QUERY_MAX_LENGTH}
                      value={deferFilters ? filterDraft.searchProduct : searchInput}
                      onChange={(e) => {
                        const value = clampSearchQuery(e.target.value);
                        if (deferFilters) {
                          setFilterDraft((d) =>
                            d ? { ...d, searchProduct: value } : d,
                          );
                        } else {
                          handleSearchInputChange(value);
                        }
                      }}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    </FilterSearchField>
                    {!deferFilters && isSearching ? (
                      <MdAutorenew
                        size={18}
                        className={`${style.searchSpinner} the-spinner`}
                        aria-hidden
                      />
                    ) : null}
                  </div>
                </div>

                <div className={`${style.filterGroup} ${style.filterGroupPayment}`}>
                  <label htmlFor="paymentStatusMobile" className={style.filterLabel}>
                    Estado de pago
                  </label>
                  <select
                    className={style.filterControl}
                    id="paymentStatusMobile"
                    value={
                      deferFilters
                        ? filterDraft.paymentStatus
                        : dataFilter.paymentStatus
                    }
                    onChange={(event) => {
                      const value = event.target.value;
                      if (deferFilters) {
                        setFilterDraft((d) =>
                          d ? { ...d, paymentStatus: value } : d,
                        );
                      } else {
                        updateFilter({ paymentStatus: value });
                      }
                    }}
                  >
                    <option value="allPayment">Todos</option>
                    <option value="paid">Pagado</option>
                    <option value="payment_pending">Pendiente</option>
                    <option value="cancelled">Cancelado</option>
                  </select>
                </div>

                <div className={`${style.filterGroup} ${style.filterGroupStatus}`}>
                  <label htmlFor="stateMobile" className={style.filterLabel}>Estado de envío</label>
                  <select
                    className={style.filterControl}
                    id="stateMobile"
                    value={deferFilters ? filterDraft.status : dataFilter.status}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (deferFilters) {
                        setFilterDraft((d) =>
                          d ? { ...d, status: value } : d,
                        );
                      } else {
                        updateFilter({ status: value });
                      }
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
                  <div className={style.dateRangeMobile}>
                    <DateFilterInput
                      className={style.filterControl}
                      aria-label="Fecha desde"
                      value={
                        deferFilters
                          ? filterDraft.startDate
                          : dataFilter.startDate || ""
                      }
                      onChange={(value) => {
                        if (deferFilters) {
                          setFilterDraft((d) =>
                            d ? { ...d, startDate: value } : d,
                          );
                        } else {
                          updateFilter({ startDate: value });
                        }
                      }}
                    />
                    <DateFilterInput
                      className={style.filterControl}
                      aria-label="Fecha hasta"
                      value={
                        deferFilters
                          ? filterDraft.endDate
                          : dataFilter.endDate || ""
                      }
                      onChange={(value) => {
                        if (deferFilters) {
                          setFilterDraft((d) =>
                            d ? { ...d, endDate: value } : d,
                          );
                        } else {
                          updateFilter({ endDate: value });
                        }
                      }}
                    />
                  </div>
                </div>

                {(deferFilters ? draftHasFilters : hasActiveFilters) ? (
                  <button
                    type="button"
                    className={style.clearFiltersBtn}
                    style={{ marginTop: 8 }}
                    onClick={handleClearFilters}
                  >
                    Limpiar filtros
                  </button>
                ) : null}
              </div>
            </div>
            <div className={style.mobileFiltersFooter}>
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
        {/* --- FIN DE BARRA MÓVIL Y OVERLAYS --- */}

        <div className={`${style.filtersCard} ${style.desktopOnlyFilters}`}>
          <div className={style.filtersHeader}>
            <h2 className={style.filtersTitle}>Búsqueda avanzada</h2>
            {hasActiveFilters ? (
              <button
                type="button"
                className={style.clearFiltersBtn}
                onClick={handleClearFilters}
              >
                Limpiar filtros
              </button>
            ) : null}
          </div>

          <div className={style.filtersGrid}>
            <div className={`${style.filterGroup} ${style.filterGroupPayment}`}>
              <label htmlFor="paymentStatus" className={style.filterLabel}>
                Estado de pago
              </label>
              <select
                className={style.filterControl}
                id="paymentStatus"
                value={dataFilter.paymentStatus}
                onChange={(event) => {
                  updateFilter({ paymentStatus: event.target.value });
                }}
              >
                <option value="allPayment">Todos</option>
                <option value="paid">Pagado</option>
                <option value="payment_pending">Pendiente</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>

            <div className={`${style.filterGroup} ${style.filterGroupStatus}`}>
              <label htmlFor="state" className={style.filterLabel}>
                Estado de envío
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
                <FilterSearchField
                  value={searchInput}
                  onClear={() => handleSearchInputChange("")}
                >
                <input
                  id="searchProduct"
                  type="search"
                  className={style.filterControl}
                  placeholder="Producto, #orden o guía..."
                  maxLength={SEARCH_QUERY_MAX_LENGTH}
                  value={searchInput}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
                </FilterSearchField>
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
                  background: "var(--app-brand)",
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
