"use client";

import styles from "./detallesPedido.module.css";
import useService from "../../services/useService";
import useDetallesPedido, {
  ORDER_SALES_PAGE_SIZE,
} from "./useDetallesPedido";
import { useEffect, useRef, type ChangeEvent } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import PaginationComponent from "@/app/components/pagination/PaginationComponent";
import EmptyState from "@/app/components/emptyState/EmptyState";
import { Alert } from "@mui/material";
import {
  Calendar,
  CreditCard,
  Package,
  Truck,
  CheckCircle2,
  ArrowLeft,
  ChevronRight,
  Store,
  Mail,
  MapPin,
  Info,
  Landmark,
  Wallet,
  Clock3,
  ShoppingCart,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { MdAccountBalance, MdAutorenew, MdEmail, MdMoney } from "react-icons/md";
import {
  formatDeliveryAddressLines,
  formatShipmentMethodLabel,
  getOrderCustomerEmail,
  getOrderDeliveryAddresses,
  getOrderDeliverySummary,
  getOrderDigitalDeliveries,
  getOrderHeroContent,
  getOrderPickupLocations,
  getOrderSalesCount,
  getSaleDeliveryInfo,
  normalizeShippingMethod,
  resolveOrderDetailMode,
  scrollToDeliveryAnchor,
  shouldShowShipmentTracking,
  type OrderDeliveryProduct,
  type SaleDeliveryKind,
} from "../../utils/orderDetailHelpers";
import {
  formatPaymentMethodLabel,
  getCancelRefundNotice,
} from "../../utils/historyPaymentMessages";
import { getSalesByUserCostBreakdown, getSaleLineTotal, getSaleUnitPrice } from "../../utils/orderCostBreakdown";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import {
  LIST_RESULTS_HEADER_ID,
  scrollAppToListPaginationTop,
} from "@/app/utils/scrollUtils";
import useAuthGuard from "@/app/hooks/useAuthGuard";
import AccountLoading from "@/app/components/authGuard/AccountLoading";
import AccountAuthRequired from "@/app/components/authGuard/AccountAuthRequired";
import {
  formatShipStatusChangedAt,
  maxStatusChangedAt,
  shipStatusChangedAtLabel,
} from "@/app/utils/shipStatusChangedAt";

function resolvePayLabel(
  payMethod?: string | null,
  cardLast4?: string | null,
) {
  const digits = String(cardLast4 ?? "")
    .replace(/\D/g, "")
    .slice(-4);
  const withDigits =
    digits.length === 4 ? ` terminada en ${digits}` : "";

  if (payMethod === "tarjeta_de_debito") {
    return `Tarjeta de Débito${withDigits}`;
  }
  if (payMethod === "tarjeta_de_credito") {
    return `Tarjeta de Crédito${withDigits}`;
  }
  if (payMethod === "mercadopago") {
    return `Mercado Pago${withDigits}`;
  }
  if (payMethod === "transferencia_bancaria") return "Transferencia bancaria";
  return formatPaymentMethodLabel(payMethod ?? undefined);
}

function DeliveryKindIcon({
  kind,
  size = 16,
}: {
  kind: SaleDeliveryKind;
  size?: number;
}) {
  if (kind === "pickup") return <Store size={size} aria-hidden />;
  if (kind === "digital") return <Mail size={size} aria-hidden />;
  if (kind === "home") return <Truck size={size} aria-hidden />;
  return <MapPin size={size} aria-hidden />;
}

function ShippingMethodVisual({
  method,
  kind,
  size = 16,
}: {
  method?: string | null;
  kind?: SaleDeliveryKind;
  size?: number;
}) {
  const normalized = normalizeShippingMethod(method);
  if (normalized === "estafeta") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/estafeta.png"
        alt="Estafeta"
        className={styles.carrierLogo}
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
        className={styles.carrierLogo}
        width={88}
        height={24}
      />
    );
  }
  if (normalized === "envioleon") {
    return <ShoppingCart size={size} aria-hidden />;
  }
  return <DeliveryKindIcon kind={kind ?? "unknown"} size={size} />;
}

function resolveOrderWideStatusDateLabel(opts: {
  isCancelled: boolean;
  shipStatuses: string[];
}): string {
  const { isCancelled, shipStatuses } = opts;
  if (isCancelled) return "Fecha de cancelación";
  const statuses = shipStatuses.filter(Boolean);
  if (statuses.length === 0) return "Fecha de actualización";
  if (statuses.every((s) => s === "enviado")) return "Fecha de envío";
  if (statuses.every((s) => s === "disponible")) return "Fecha de disponibilidad";
  if (statuses.every((s) => s === "procesando")) return "Fecha de preparación";
  if (statuses.every((s) => s === "cancelado")) return "Fecha de cancelación";
  if (
    statuses.every(
      (s) => s === "entregado" || s === "completado" || s === "completada",
    )
  ) {
    return "Fecha de entrega";
  }
  return "Fecha de actualización";
}

function normalizeShip(status?: string | null) {
  return String(status ?? "").trim().toLowerCase();
}

function getShipBadge(status?: string | null): {
  label: string;
  className: string;
  Icon: LucideIcon;
} {
  const value = normalizeShip(status);
  if (value === "cancelado") {
    return { label: "Cancelado", className: styles.shipCancelled, Icon: XCircle };
  }
  if (value === "enviado") {
    return { label: "En camino", className: styles.shipShipped, Icon: Truck };
  }
  if (value === "disponible") {
    return {
      label: "Listo para recoger",
      className: styles.shipReady,
      Icon: Store,
    };
  }
  if (value === "entregado" || value === "completada" || value === "completado") {
    return {
      label: "Entregado",
      className: styles.shipDelivered,
      Icon: CheckCircle2,
    };
  }
  return {
    label: "En preparación",
    className: styles.shipProcessing,
    Icon: Clock3,
  };
}

type ProgressState = "done" | "active" | "todo";

function buildProgressSteps(opts: {
  isCancelled: boolean;
  isInProgress: boolean;
  shipStatuses: string[];
}): { key: string; label: string; state: ProgressState }[] {
  const { isCancelled, isInProgress, shipStatuses } = opts;
  const all = shipStatuses.filter(Boolean);
  const allDelivered =
    all.length > 0 &&
    all.every((s) => s === "entregado" || s === "completado" || s === "completada");
  const anyTransit = all.some(
    (s) => s === "enviado" || s === "disponible",
  );
  const anyProcessing = all.some((s) => s === "procesando" || !s);

  if (isCancelled) {
    return [
      { key: "paid", label: "Pagado", state: "done" },
      { key: "prep", label: "Preparación", state: "done" },
      { key: "ship", label: "Envío", state: "todo" },
      { key: "end", label: "Cancelado", state: "active" },
    ];
  }

  const paid: ProgressState = "done";
  let prep: ProgressState = "todo";
  let ship: ProgressState = "todo";
  let end: ProgressState = "todo";

  if (allDelivered) {
    prep = "done";
    ship = "done";
    end = "done";
  } else if (anyTransit) {
    prep = "done";
    ship = "active";
  } else if (isInProgress || anyProcessing || all.length === 0) {
    prep = "active";
  } else {
    prep = "done";
    ship = "done";
    end = "done";
  }

  return [
    { key: "paid", label: "Pagado", state: paid },
    { key: "prep", label: "Preparación", state: prep },
    { key: "ship", label: "En camino", state: ship },
    { key: "end", label: "Entregado", state: end },
  ];
}

function productImageSrc(imageUrl?: string | null) {
  return imageUrl && imageUrl.trim() ? imageUrl : "/imagen-no-encontrada.png";
}

/** Suaviza nombres que vienen en MAYÚSCULAS desde el catálogo. */
function formatProductDisplayName(name?: string | null): string {
  const trimmed = String(name ?? "").trim();
  if (!trimmed) return "Producto";

  const letters = trimmed.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
  if (!letters) return trimmed;

  const upperCount = [...letters].filter(
    (ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase(),
  ).length;
  if (upperCount / letters.length < 0.72) return trimmed;

  return trimmed
    .toLowerCase()
    .replace(/(^|[\s(/\-.,])([\p{L}])/gu, (_m, sep: string, ch: string) => {
      return `${sep}${ch.toUpperCase()}`;
    });
}

const DetallesPedido = () => {
  const { isAuthenticated } = useAuthGuard();
  const { formatCurrency, onRouterLink } = useService();
  const {
    dataSalesByUser,
    loading,
    productsLoading,
    handleGetSalesByUser,
  } = useDetallesPedido();
  const orderLoadedRef = useRef(false);
  const pendingScrollToProductsRef = useRef(false);
  const seenProductsLoadingRef = useRef(false);

  const router = useParams();
  const nextRouter = useRouter();
  const searchParams = useSearchParams();
  const { idDetallePedido } = router;
  const salesPage = Math.max(1, Number(searchParams.get("page")) || 1);

  useEffect(() => {
    orderLoadedRef.current = false;
  }, [idDetallePedido]);

  useEffect(() => {
    if (isAuthenticated !== true || !idDetallePedido) return;
    handleGetSalesByUser(String(idDetallePedido), salesPage, {
      productsOnly: orderLoadedRef.current,
    });
    orderLoadedRef.current = true;
  }, [idDetallePedido, salesPage, isAuthenticated]);

  useEffect(() => {
    if (!pendingScrollToProductsRef.current) return;
    if (productsLoading) {
      seenProductsLoadingRef.current = true;
      return;
    }
    if (!seenProductsLoadingRef.current || !dataSalesByUser) return;
    pendingScrollToProductsRef.current = false;
    seenProductsLoadingRef.current = false;
    const id = window.requestAnimationFrame(() => {
      scrollAppToListPaginationTop(LIST_RESULTS_HEADER_ID, { force: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [productsLoading, dataSalesByUser, salesPage]);

  const customerEmail = getOrderCustomerEmail(dataSalesByUser);
  const detailMode = resolveOrderDetailMode(dataSalesByUser);
  const deliverySummary = getOrderDeliverySummary(dataSalesByUser);
  const heroContent = detailMode
    ? getOrderHeroContent(dataSalesByUser, detailMode, deliverySummary)
    : null;
  const isCancelled = detailMode === "cancelled";
  const refundNotice =
    isCancelled && dataSalesByUser
      ? getCancelRefundNotice(dataSalesByUser.pay_method)
      : null;
  const RefundIcon =
    refundNotice?.tone === "card"
      ? CreditCard
      : refundNotice?.tone === "branch"
        ? Landmark
        : refundNotice?.tone === "cash"
          ? Wallet
          : Info;
  const isInProgress = detailMode === "in_progress";
  const costBreakdown = dataSalesByUser
    ? getSalesByUserCostBreakdown(dataSalesByUser)
    : null;

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  if (loading) {
    return (
      <section className={styles.page}>
        <div className={styles.container}>
          <div className={styles.loadingState}>
            <MdAutorenew size={24} className="the-spinner" />
            Cargando detalles del pedido...
          </div>
        </div>
      </section>
    );
  }

  if (!dataSalesByUser || !detailMode || !heroContent) {
    return (
      <section className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyWrap}>
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => onRouterLink("/historial-de-compras")}
            >
              <ArrowLeft size={16} />
              Mis compras
            </button>
            <EmptyState
              title="Detalles no disponibles"
              description="No encontramos detalles para este pedido. Si acabas de pagar, espera un momento e inténtalo de nuevo."
              icon="orders"
            />
          </div>
        </div>
      </section>
    );
  }

  const deliveryAddresses = getOrderDeliveryAddresses(dataSalesByUser);
  const pickupLocations = getOrderPickupLocations(dataSalesByUser);
  const digitalDeliveries = getOrderDigitalDeliveries(dataSalesByUser);

  const statusChangedTimestamp =
    maxStatusChangedAt(dataSalesByUser.sales ?? []) ||
    maxStatusChangedAt(
      (dataSalesByUser.shipments ?? []).map((item) => ({
        statusChangedAt: item.statusChangedAt,
      })),
    );

  const shipStatuses = [
    ...(dataSalesByUser.sales ?? []).map((s) => normalizeShip(s.shipStatus)),
    ...(dataSalesByUser.shipments ?? []).map((s) => normalizeShip(s.status)),
  ].filter(Boolean);

  const orderWideStatusDateLabel = resolveOrderWideStatusDateLabel({
    isCancelled,
    shipStatuses,
  });

  const formattedStatusChangedAt = formatShipStatusChangedAt(
    statusChangedTimestamp,
  );

  const productsCount = getOrderSalesCount(dataSalesByUser);
  const salesPagination = dataSalesByUser.salesPagination;
  const salesTotalPages = salesPagination?.totalPages ?? 1;
  const currentSalesPage = salesPagination?.page ?? salesPage;
  const grandTotal = costBreakdown?.grandTotal ?? 0;
  const payLabel = resolvePayLabel(
    dataSalesByUser.pay_method,
    dataSalesByUser.cardLast4,
  );

  const progressSteps = buildProgressSteps({
    isCancelled,
    isInProgress,
    shipStatuses,
  });

  const handleSalesPageChange = (
    _event: ChangeEvent<unknown>,
    value: number,
  ) => {
    if (
      !Number.isFinite(value) ||
      value < 1 ||
      value === salesPage ||
      productsLoading
    ) {
      return;
    }
    pendingScrollToProductsRef.current = true;
    seenProductsLoadingRef.current = false;
    nextRouter.push(`/detalles-pedido/${idDetallePedido}?page=${value}`, {
      scroll: false,
    });
  };

  const renderDeliveryProducts = (products: OrderDeliveryProduct[]) => {
    if (!products.length) return null;
    return (
      <div className={styles.deliveryProducts}>
        <p className={styles.deliveryProductsLabel}>
          {products.length === 1
            ? "Producto incluido"
            : `${products.length} productos incluidos`}
        </p>
        <ul className={styles.deliveryProductsList}>
          {products.map((product) => (
            <li key={product.idSale} className={styles.deliveryProductRow}>
              <div className={styles.deliveryProductThumb}>
                <ImgWithFallback
                  src={productImageSrc(product.imageUrl)}
                  alt={product.name}
                  className={styles.deliveryProductImage}
                  loading="lazy"
                />
              </div>
                  <div className={styles.deliveryProductMeta}>
                <span className={styles.deliveryProductName} title={product.name}>
                  {formatProductDisplayName(product.name)}
                </span>
                <span className={styles.deliveryProductQty}>
                  Cantidad {product.quantity}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <section className={styles.page}>
      <div className={styles.bgGlow} aria-hidden />
      <div className={styles.container}>
        <div className={styles.topBar}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={() => onRouterLink("/historial-de-compras")}
          >
            <ArrowLeft size={16} />
            Mis compras
          </button>
          <div className={styles.topBarMeta}>
            <span className={styles.topBarOrder}>Orden #{idDetallePedido}</span>
            <span className={styles.topBarTotal}>
              {formatCurrency(grandTotal)}
            </span>
          </div>
        </div>

        <header className={styles.hero}>
          <div className={styles.heroAccent} aria-hidden />
          <div className={styles.heroTop}>
            <div className={styles.heroCopy}>
              <p className={styles.heroEyebrow}>{heroContent.label}</p>
              <h1 className={styles.heroTitle}>Orden #{idDetallePedido}</h1>
              <p className={styles.heroSubtitle}>{heroContent.subtitle}</p>
            </div>
            <span
              className={`${styles.statusBadge} ${
                isCancelled
                  ? styles.statusBadgeCancelled
                  : isInProgress
                    ? styles.statusBadgeProgress
                    : styles.statusBadgePaid
              }`}
            >
              {isCancelled ? (
                <XCircle size={16} aria-hidden />
              ) : isInProgress ? (
                <Truck size={16} aria-hidden />
              ) : (
                <CheckCircle2 size={16} aria-hidden />
              )}
              {isCancelled
                ? "Cancelado"
                : isInProgress
                  ? "En proceso"
                  : "Pagado"}
            </span>
          </div>

          <div className={styles.metaRow}>
            <span className={styles.metaPill}>
              <Calendar size={15} aria-hidden />
              <span>
                <strong>Compra</strong>
                {new Date(dataSalesByUser.createdAt).toLocaleString("es-MX", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </span>
            <span className={styles.metaPill}>
              <Clock3 size={15} aria-hidden />
              <span>
                <strong>{orderWideStatusDateLabel}</strong>
                {formattedStatusChangedAt || "Pendiente"}
              </span>
            </span>
            {productsCount > 0 ? (
              <span className={styles.metaPill}>
                <Package size={15} aria-hidden />
                <span>
                  <strong>Artículos</strong>
                  {productsCount} producto{productsCount !== 1 ? "s" : ""}
                </span>
              </span>
            ) : null}
          </div>

          {heroContent.chips.length > 0 ? (
            <div className={styles.chipRow} aria-label="Tipos de entrega">
              {heroContent.chips.map((chip) => (
                <span
                  key={chip.kind}
                  className={`${styles.chip} ${
                    chip.kind === "home"
                      ? styles.chipHome
                      : chip.kind === "pickup"
                        ? styles.chipPickup
                        : chip.kind === "digital"
                          ? styles.chipDigital
                          : ""
                  }`}
                >
                  <DeliveryKindIcon kind={chip.kind} size={14} />
                  {chip.label}
                </span>
              ))}
            </div>
          ) : null}

          <div className={styles.progressBlock} aria-label="Progreso del pedido">
            <p className={styles.progressTitle}>Seguimiento</p>
            <div className={styles.progressTrack}>
              {progressSteps.map((step) => (
                <div
                  key={step.key}
                  className={`${styles.progressStep} ${
                    step.state === "done"
                      ? styles.progressStepDone
                      : step.state === "active"
                        ? styles.progressStepActive
                        : ""
                  }`}
                >
                  <span className={styles.progressDot}>
                    {step.state === "done" ? (
                      <CheckCircle2 size={14} aria-hidden />
                    ) : (
                      <span className={styles.progressDotInner} />
                    )}
                  </span>
                  <span className={styles.progressLabel}>{step.label}</span>
                </div>
              ))}
            </div>
          </div>
        </header>

        <div className={styles.layout}>
          <div className={styles.mainCol}>
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.panelIcon}>
                    <MapPin size={18} aria-hidden />
                  </span>
                  Entrega
                </h2>
              </div>
              <div className={styles.panelBody}>
                {heroContent.isMixed ? (
                  <div className={styles.mixedNote}>
                    <p className={styles.mixedNoteTitle}>
                      Entregas de este pedido
                    </p>
                    <p className={styles.mixedNoteText}>
                      Cada producto puede tener un método distinto. Toca el
                      detalle en un producto para ir a su entrega.
                    </p>
                  </div>
                ) : null}

                {deliverySummary.hasHomeDelivery &&
                deliveryAddresses.length > 0 ? (
                  <div className={styles.deliveryGroup}>
                    <p className={styles.deliveryGroupTitle}>
                      Domicilio
                      <span className={styles.deliveryGroupCount}>
                        {deliveryAddresses.length}
                      </span>
                    </p>
                    <div className={styles.deliveryGrid}>
                      {deliveryAddresses.map((item, index) => {
                        const { primary, secondary } =
                          formatDeliveryAddressLines(item.address);
                        const methodLabel = formatShipmentMethodLabel(
                          item.shippingMethod,
                        );
                        return (
                          <article
                            key={item.idShipment}
                            id={`delivery-shipment-${item.idShipment}`}
                            className={styles.deliveryCard}
                          >
                            <div className={styles.deliveryCardHead}>
                              <span
                                className={`${styles.badge} ${styles.badgeHome}`}
                              >
                                <Truck size={13} aria-hidden />
                                A domicilio
                                {deliveryAddresses.length > 1
                                  ? ` ${index + 1}`
                                  : ""}
                              </span>
                              {item.shippingMethod ? (
                                <span className={styles.carrierPill}>
                                  <ShippingMethodVisual
                                    method={item.shippingMethod}
                                    kind="home"
                                    size={18}
                                  />
                                  {normalizeShippingMethod(
                                    item.shippingMethod,
                                  ) === "envioleon" ? (
                                    <span>{methodLabel || "Envío León"}</span>
                                  ) : null}
                                </span>
                              ) : methodLabel ? (
                                <span className={styles.methodPill}>
                                  {methodLabel}
                                </span>
                              ) : null}
                            </div>
                            <p className={styles.deliveryLine}>{primary}</p>
                            <p className={styles.deliveryLineMuted}>
                              {secondary}
                            </p>
                            {item.trackingNumber &&
                            shouldShowShipmentTracking(item.status) ? (
                              <p className={styles.trackingBox}>
                                Guía {item.trackingNumber}
                              </p>
                            ) : null}
                            {renderDeliveryProducts(item.products)}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {deliverySummary.hasPickup && pickupLocations.length > 0 ? (
                  <div className={styles.deliveryGroup}>
                    <p className={styles.deliveryGroupTitle}>
                      Sucursal
                      <span className={styles.deliveryGroupCount}>
                        {pickupLocations.length}
                      </span>
                    </p>
                    <div className={styles.deliveryGrid}>
                      {pickupLocations.map((location, index) => (
                        <article
                          key={location.idShipment}
                          id={`delivery-shipment-${location.idShipment}`}
                          className={styles.deliveryCard}
                        >
                          <div className={styles.deliveryCardHead}>
                            <span
                              className={`${styles.badge} ${styles.badgePickup}`}
                            >
                              <Store size={13} aria-hidden />
                              Sucursal
                              {pickupLocations.length > 1
                                ? ` ${index + 1}`
                                : ""}
                            </span>
                          </div>
                          <p className={styles.deliveryLine}>
                            {location.branchName}
                          </p>
                          {renderDeliveryProducts(location.products)}
                        </article>
                      ))}
                    </div>
                  </div>
                ) : null}

                {deliverySummary.hasDigital && digitalDeliveries.length > 0 ? (
                  <div className={styles.deliveryGroup}>
                    <p className={styles.deliveryGroupTitle}>
                      Digital
                      <span className={styles.deliveryGroupCount}>
                        {digitalDeliveries.length}
                      </span>
                    </p>
                    <div className={styles.deliveryGrid}>
                      {digitalDeliveries.map((delivery, index) => (
                        <article
                          key={delivery.idShipment}
                          id={`delivery-shipment-${delivery.idShipment}`}
                          className={styles.deliveryCard}
                        >
                          <div className={styles.deliveryCardHead}>
                            <span
                              className={`${styles.badge} ${styles.badgeDigital}`}
                            >
                              <Mail size={13} aria-hidden />
                              Licencia
                              {digitalDeliveries.length > 1
                                ? ` ${index + 1}`
                                : ""}
                            </span>
                            <span className={styles.methodPill}>
                              Entrega digital
                            </span>
                          </div>
                          <p className={styles.deliveryLine}>
                            <MdEmail size={18} className={styles.inlineIcon} />
                            {customerEmail || "Correo de tu cuenta"}
                          </p>
                          <Alert
                            severity={
                              dataSalesByUser.status === "paid"
                                ? delivery.status === "enviado" ||
                                  delivery.status === "entregado"
                                  ? "success"
                                  : "info"
                                : "warning"
                            }
                            sx={{ borderRadius: "12px" }}
                          >
                            {delivery.status === "enviado" ||
                            delivery.status === "entregado"
                              ? "Ya enviamos la información de tu licencia. Revisa también spam."
                              : dataSalesByUser.status === "paid"
                                ? "Pago confirmado. Te enviaremos la licencia a ese correo."
                                : "Al confirmar el pago, enviaremos la licencia a ese correo."}
                          </Alert>
                          {renderDeliveryProducts(delivery.products)}
                        </article>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            <section
              id={LIST_RESULTS_HEADER_ID}
              className={`${styles.panel} ${styles.productsPanel}`}
            >
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.panelIcon}>
                    <Package size={18} aria-hidden />
                  </span>
                  Productos
                </h2>
                {productsCount > 0 ? (
                  <span className={styles.panelCount}>{productsCount}</span>
                ) : null}
              </div>

              {productsLoading ? (
                <div className={styles.productsLoading}>
                  <MdAutorenew size={22} className="the-spinner" />
                  Cargando productos...
                </div>
              ) : null}

              <div
                className={`${styles.productList} ${
                  productsLoading ? styles.productListDim : ""
                }`}
              >
                {(dataSalesByUser.sales ?? []).map((product, indexProduct) => {
                  const globalProductIndex =
                    (currentSalesPage - 1) * ORDER_SALES_PAGE_SIZE +
                    indexProduct;
                  const deliveryInfo = getSaleDeliveryInfo(
                    dataSalesByUser,
                    product,
                    globalProductIndex,
                  );
                  const ship = getShipBadge(product.shipStatus);
                  const ShipIcon = ship.Icon;
                  const lineTotal = getSaleLineTotal(product);
                  const unitPrice = getSaleUnitPrice(product);
                  const productName = formatProductDisplayName(
                    product.products?.name,
                  );
                  const imageSrc = productImageSrc(
                    product.products?.image_url?.[0],
                  );
                  const statusDate = formatShipStatusChangedAt(
                    product.statusChangedAt,
                  );

                  return (
                    <article
                      key={product.idSale ?? indexProduct}
                      className={styles.productCard}
                    >
                      <div className={styles.productMedia}>
                        <ImgWithFallback
                          src={imageSrc}
                          alt={productName}
                          className={styles.productImage}
                          loading="lazy"
                        />
                      </div>

                      <div className={styles.productBody}>
                        <h3
                          className={styles.productName}
                          title={productName}
                          onClick={() =>
                            onRouterLink(
                              `/detailsProduct/${product.products?.idProduct}`,
                            )
                          }
                        >
                          {productName}
                        </h3>

                        {product.shipStatus ? (
                          <div className={styles.shipBlock}>
                            <span
                              className={`${styles.shipBadge} ${ship.className}`}
                            >
                              <ShipIcon size={13} strokeWidth={2.4} />
                              {ship.label}
                            </span>
                            {statusDate ? (
                              <p className={styles.shipDate}>
                                <span className={styles.shipDateLabel}>
                                  {shipStatusChangedAtLabel(product.shipStatus)}
                                  :
                                </span>{" "}
                                {statusDate}
                              </p>
                            ) : null}
                          </div>
                        ) : null}

                        <button
                          type="button"
                          className={`${styles.deliveryJump} ${
                            deliveryInfo.kind === "home"
                              ? styles.deliveryJumpHome
                              : deliveryInfo.kind === "pickup"
                                ? styles.deliveryJumpPickup
                                : deliveryInfo.kind === "digital"
                                  ? styles.deliveryJumpDigital
                                  : ""
                          }`}
                          onClick={() =>
                            scrollToDeliveryAnchor(
                              deliveryInfo.anchorId,
                              styles.highlight,
                            )
                          }
                          disabled={!deliveryInfo.anchorId}
                          title={
                            deliveryInfo.anchorId
                              ? "Ver detalle de entrega"
                              : undefined
                          }
                        >
                          <span className={styles.deliveryJumpIcon}>
                            <ShippingMethodVisual
                              method={deliveryInfo.shippingMethod}
                              kind={deliveryInfo.kind}
                              size={18}
                            />
                          </span>
                          <span className={styles.deliveryJumpText}>
                            <span className={styles.deliveryJumpType}>
                              {deliveryInfo.typeLabel}
                            </span>
                            <span className={styles.deliveryJumpDetail}>
                              {deliveryInfo.detailLabel}
                            </span>
                          </span>
                          {deliveryInfo.anchorId ? (
                            <span className={styles.deliveryJumpChevron} aria-hidden>
                              <ChevronRight size={18} />
                            </span>
                          ) : null}
                        </button>

                        <div className={styles.productFooter}>
                          <span className={styles.qtyChip}>
                            Cantidad {product.quantity}
                          </span>
                          <div className={styles.priceBlock}>
                            {Number(product.quantity) > 1 ? (
                              <span className={styles.unitPrice}>
                                {formatCurrency(unitPrice)} c/u
                              </span>
                            ) : null}
                            <span className={styles.linePrice}>
                              {formatCurrency(lineTotal)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {salesTotalPages > 1 ? (
                <div className={styles.pagination}>
                  <p className={styles.paginationMeta}>
                    Mostrando{" "}
                    {(currentSalesPage - 1) * ORDER_SALES_PAGE_SIZE + 1}-
                    {Math.min(
                      currentSalesPage * ORDER_SALES_PAGE_SIZE,
                      productsCount,
                    )}{" "}
                    de {productsCount}
                  </p>
                  <PaginationComponent
                    count={salesTotalPages}
                    page={currentSalesPage}
                    onChange={handleSalesPageChange}
                  />
                </div>
              ) : null}
            </section>
          </div>

          <aside className={styles.sideCol}>
            <section className={`${styles.panel} ${styles.summary}`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.panelIcon}>
                    <CreditCard size={18} aria-hidden />
                  </span>
                  Resumen
                </h2>
              </div>

              <div className={styles.summaryBody}>
                <div
                  className={
                    isCancelled ? styles.payStatusCancelled : styles.payStatus
                  }
                >
                  <div className={styles.payStatusMain}>
                    <span
                      className={
                        isCancelled
                          ? styles.payStatusMarkCancelled
                          : styles.payStatusMark
                      }
                      aria-hidden
                    >
                      {isCancelled ? (
                        <XCircle size={22} strokeWidth={2.2} />
                      ) : (
                        <CheckCircle2 size={22} strokeWidth={2.2} />
                      )}
                    </span>
                    <div className={styles.payStatusCopy}>
                      <p className={styles.payStatusLabel}>Estado del pago</p>
                      <p className={styles.payStatusValue}>
                        {isCancelled ? "Cancelado" : "Pagado"}
                      </p>
                    </div>
                  </div>

                  {refundNotice ? (
                    <aside
                      className={`${styles.refundCallout} ${
                        refundNotice.tone === "card"
                          ? styles.refundCallout_card
                          : refundNotice.tone === "branch"
                            ? styles.refundCallout_branch
                            : refundNotice.tone === "cash"
                              ? styles.refundCallout_cash
                              : styles.refundCallout_default
                      }`}
                      role="status"
                    >
                      <span className={styles.refundCalloutIcon} aria-hidden>
                        <RefundIcon size={18} strokeWidth={2.25} />
                      </span>
                      <div>
                        <strong className={styles.refundCalloutTitle}>
                          {refundNotice.title}
                        </strong>
                        <p className={styles.refundCalloutText}>
                          {refundNotice.message}
                        </p>
                      </div>
                    </aside>
                  ) : null}

                  {isCancelled && dataSalesByUser.cancelReason ? (
                    <aside className={styles.cancelReason} role="note">
                      <strong className={styles.cancelReasonTitle}>
                        Motivo de cancelación
                      </strong>
                      <p className={styles.cancelReasonText}>
                        {dataSalesByUser.cancelReason}
                      </p>
                    </aside>
                  ) : null}
                </div>

                <div>
                  <p className={styles.fieldLabel}>Método de pago</p>
                  <div className={styles.paymentBox}>
                    <span className={styles.paymentIcon}>
                      {dataSalesByUser.pay_method === "tarjeta_de_debito" ||
                      dataSalesByUser.pay_method === "tarjeta_de_credito" ? (
                        <CreditCard size={18} />
                      ) : dataSalesByUser.pay_method ===
                        "transferencia_bancaria" ? (
                        <MdAccountBalance size={18} />
                      ) : (
                        <MdMoney size={18} />
                      )}
                    </span>
                    <span className={styles.paymentLabel}>{payLabel}</span>
                  </div>
                </div>

                {costBreakdown ? (
                  <div className={styles.costList}>
                    <div className={styles.costRow}>
                      <span>Subtotal productos</span>
                      <span>
                        {formatCurrency(costBreakdown.productsSubtotal)}
                      </span>
                    </div>
                    {costBreakdown.shippingTotal > 0 ? (
                      <div className={styles.costRow}>
                        <span>Envío</span>
                        <span>
                          {formatCurrency(costBreakdown.shippingTotal)}
                        </span>
                      </div>
                    ) : null}
                    {costBreakdown.insuranceTotal > 0 ? (
                      <div className={styles.costRow}>
                        <span>Seguro</span>
                        <span>
                          {formatCurrency(costBreakdown.insuranceTotal)}
                        </span>
                      </div>
                    ) : null}
                    <div className={`${styles.costRow} ${styles.costRowTotal}`}>
                      <span>Total</span>
                      <span>{formatCurrency(costBreakdown.grandTotal)}</span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className={styles.summaryFooter}>
                <div className={styles.totalBox}>
                  <div>
                    <p className={styles.totalLabel}>Total pagado</p>
                    <p className={styles.totalValue}>
                      {formatCurrency(grandTotal)}
                    </p>
                  </div>
                  <span className={styles.totalIcon} aria-hidden>
                    <Package size={20} />
                  </span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
};

export default DetallesPedido;
