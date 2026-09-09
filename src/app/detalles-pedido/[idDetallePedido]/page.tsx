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
  Store,
  Mail,
  MapPin,
  Info,
  Landmark,
  Wallet,
} from "lucide-react";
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
  resolveOrderDetailMode,
  scrollToDeliveryAnchor,
  shouldShowShipmentTracking,
  type SaleDeliveryKind,
} from "../../utils/orderDetailHelpers";
import {
  formatPaymentMethodLabel,
  getCancelRefundNotice,
} from "../../utils/historyPaymentMessages";
import { getSalesByUserCostBreakdown } from "../../utils/orderCostBreakdown";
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

function resolvePayLabel(payMethod?: string | null) {
  if (payMethod === "tarjeta_de_debito") return "Tarjeta de Débito";
  if (payMethod === "tarjeta_de_credito") return "Tarjeta de Crédito";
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
    // Esperar a que la carga de productos haya arrancado y terminado.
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
      <div className={styles.loadingState}>
        <MdAutorenew size={24} className="the-spinner" />
        Cargando detalles del pedido...
      </div>
    );
  }

  if (!dataSalesByUser || !detailMode || !heroContent) {
    return (
      <EmptyState
        title="Detalles no disponibles"
        description="No encontramos detalles para este pedido. Si acabas de pagar, espera un momento e inténtalo de nuevo."
        icon="orders"
      />
    );
  }

  const deliveryAddresses = getOrderDeliveryAddresses(dataSalesByUser);
  const pickupLocations = getOrderPickupLocations(dataSalesByUser);
  const digitalDeliveries = getOrderDigitalDeliveries(dataSalesByUser);

  /** Solo statusChangedAt real — nunca createdAt de compra/envío. */
  const statusChangedTimestamp =
    maxStatusChangedAt(dataSalesByUser.sales ?? []) ||
    maxStatusChangedAt(
      (dataSalesByUser.shipments ?? []).map((item) => ({
        statusChangedAt: item.statusChangedAt,
      })),
    );

  const statusDateLabel = (() => {
    if (isCancelled) return "cancelación";

    const sales = dataSalesByUser.sales ?? [];
    const withDate = sales.filter((sale) => sale.statusChangedAt);
    const source = withDate.length > 0 ? withDate : sales;
    const statuses = source
      .map((sale) => String(sale.shipStatus || "").trim().toLowerCase())
      .filter(Boolean);

    if (statuses.length === 0) {
      const shipmentStatuses = (dataSalesByUser.shipments ?? [])
        .map((item) => String(item.status || "").trim().toLowerCase())
        .filter(Boolean);
      if (shipmentStatuses.every((status) => status === "enviado")) return "envío";
      if (shipmentStatuses.every((status) => status === "cancelado")) {
        return "cancelación";
      }
      return "entrega";
    }

    if (statuses.every((status) => status === "enviado")) return "envío";
    if (statuses.every((status) => status === "disponible")) return "disponibilidad";
    if (statuses.every((status) => status === "procesando")) return "proceso";
    if (statuses.every((status) => status === "cancelado")) return "cancelación";
    if (statuses.every((status) => status === "entregado")) return "entrega";
    return "actualización";
  })();

  const formattedStatusChangedAt = formatShipStatusChangedAt(
    statusChangedTimestamp,
  );

  const productsCount = getOrderSalesCount(dataSalesByUser);
  const salesPagination = dataSalesByUser.salesPagination;
  const salesTotalPages = salesPagination?.totalPages ?? 1;
  const currentSalesPage = salesPagination?.page ?? salesPage;
  const grandTotal = costBreakdown?.grandTotal ?? 0;
  const payLabel = resolvePayLabel(dataSalesByUser.pay_method);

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

  return (
    <div className={styles.page}>
      <div className={styles.stickyTopBar}>
        <button
          type="button"
          className={styles.backLinkCompact}
          onClick={() => onRouterLink("/historial-de-compras")}
        >
          <ArrowLeft size={16} />
          <span>Mis compras</span>
        </button>
        <div className={styles.stickyTopMeta}>
          <span className={styles.stickyTopOrder}>#{idDetallePedido}</span>
          <span className={styles.stickyTopTotal}>
            {formatCurrency(grandTotal)}
          </span>
        </div>
      </div>

      <div className={styles.container}>
        <header className={styles.hero}>
          <div className={styles.heroGlowTop} aria-hidden />
          <div className={styles.heroGlowBottom} aria-hidden />

          <div className={styles.heroContent}>
            <div className={styles.heroTop}>
              <div className={styles.heroIconWrap}>
                <Package size={32} color="white" />
              </div>
              <div className={styles.heroTextBlock}>
                <p className={styles.heroLabel}>{heroContent.label}</p>
                <h1 className={styles.heroTitle}>Orden #{idDetallePedido}</h1>
                {productsCount > 0 ? (
                  <p className={styles.heroProductCount}>
                    {productsCount} producto{productsCount !== 1 ? "s" : ""}
                  </p>
                ) : null}
              </div>
              <div className={styles.heroTotalBadge} aria-label="Total del pedido">
                <span className={styles.heroTotalLabel}>Total</span>
                <span className={styles.heroTotalValue}>
                  {formatCurrency(grandTotal)}
                </span>
              </div>
            </div>

            <p className={styles.heroSubtitle}>
              {isInProgress ? (
                <Truck
                  size={20}
                  color="#93c5fd"
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
              ) : (
                <CheckCircle2
                  size={20}
                  color={isCancelled ? "#fecaca" : "#86efac"}
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
              )}
              <span>{heroContent.subtitle}</span>
            </p>

            {heroContent.chips.length > 0 ? (
              <div className={styles.heroChips} aria-label="Resumen de entregas">
                {heroContent.chips.map((chip) => (
                  <span
                    key={chip.kind}
                    className={`${styles.heroChip} ${
                      chip.kind === "home"
                        ? styles.heroChipHome
                        : chip.kind === "pickup"
                          ? styles.heroChipPickup
                          : chip.kind === "digital"
                            ? styles.heroChipDigital
                            : ""
                    }`}
                  >
                    <DeliveryKindIcon kind={chip.kind} size={14} />
                    {chip.label}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </header>

        <div className={styles.grid}>
          <div className={styles.mainColumn}>
            <section className={styles.card}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Información del pedido</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.orderMetaGrid}>
                  <div className={styles.metaTile}>
                    <div className={`${styles.infoIcon} ${styles.infoIconBlue}`}>
                      <Calendar size={18} />
                    </div>
                    <div className={styles.metaTileContent}>
                      <p className={styles.infoLabel}>Fecha de compra</p>
                      <p className={styles.infoValue}>
                        {new Date(dataSalesByUser.createdAt).toLocaleString(
                          "es-MX",
                          { dateStyle: "medium", timeStyle: "short" },
                        )}
                      </p>
                    </div>
                  </div>

                  <div className={styles.metaTile}>
                    <div
                      className={`${styles.infoIcon} ${styles.infoIconGreen}`}
                    >
                      <Truck size={18} />
                    </div>
                    <div className={styles.metaTileContent}>
                      <p className={styles.infoLabel}>
                        Fecha de {statusDateLabel}
                      </p>
                      <p className={styles.infoValue}>
                        {formattedStatusChangedAt || "Pendiente"}
                      </p>
                    </div>
                  </div>
                </div>

                {heroContent.isMixed ? (
                  <div className={styles.mixedDeliveryIntro}>
                    <p className={styles.mixedDeliveryIntroTitle}>
                      Entregas de este pedido
                    </p>
                    <p className={styles.mixedDeliveryIntroText}>
                      Cada producto puede tener un método distinto. Usa las
                      tarjetas siguientes o el badge en la lista de productos
                      para ver el detalle.
                    </p>
                  </div>
                ) : null}

                {deliverySummary.hasHomeDelivery &&
                deliveryAddresses.length > 0 ? (
                  <div className={styles.deliveryAddressesSection}>
                    <p className={styles.deliveryAddressesHeading}>
                      Direcciones de entrega
                      <span className={styles.deliveryAddressesCount}>
                        {deliveryAddresses.length}
                      </span>
                    </p>
                    <div className={styles.deliveryScroller}>
                      <div className={styles.deliveryFadeLeft} aria-hidden />
                      <div className={styles.deliveryFadeRight} aria-hidden />
                      <div className={styles.deliveryAddressGrid}>
                        {deliveryAddresses.map((item, index) => {
                          const { address } = item;
                          const { primary, secondary } =
                            formatDeliveryAddressLines(address);
                          const methodLabel = formatShipmentMethodLabel(
                            item.shippingMethod,
                          );

                          return (
                            <article
                              key={item.idShipment}
                              id={`delivery-shipment-${item.idShipment}`}
                              className={styles.addressCard}
                            >
                              <div className={styles.addressCardHeader}>
                                <span
                                  className={`${styles.badge} ${styles.badgeHome}`}
                                >
                                  Entrega a domicilio
                                  {deliveryAddresses.length > 1
                                    ? ` ${index + 1}`
                                    : ""}
                                </span>
                                {methodLabel ? (
                                  <div className={styles.headerPills}>
                                    <span className={styles.methodPill}>
                                      {methodLabel}
                                    </span>
                                  </div>
                                ) : null}
                              </div>
                              <p className={styles.addressCardLine}>
                                {primary}
                              </p>
                              <p className={styles.addressCardLineMuted}>
                                {secondary}
                              </p>
                              {item.trackingNumber &&
                              shouldShowShipmentTracking(item.status) ? (
                                <p className={styles.addressCardTracking}>
                                  Guía {item.trackingNumber}
                                </p>
                              ) : null}
                              {item.products.length > 0 ? (
                                <div className={styles.addressCardProducts}>
                                  <p
                                    className={styles.addressCardProductsLabel}
                                  >
                                    {item.products.length === 1
                                      ? "Producto"
                                      : `Productos (${item.products.length})`}
                                  </p>
                                  <ul
                                    className={styles.addressCardProductsList}
                                  >
                                    {item.products.map((product) => (
                                      <li
                                        key={product.idSale}
                                        title={
                                          product.quantity > 1
                                            ? `${product.name} · x${product.quantity}`
                                            : product.name
                                        }
                                      >
                                        {product.name}
                                        {product.quantity > 1
                                          ? ` · x${product.quantity}`
                                          : ""}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                            </article>
                          );
                        })}
                      </div>
                      {deliveryAddresses.length > 1 ? (
                        <p className={styles.scrollHint}>
                          Desliza horizontalmente para ver más entregas
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {deliverySummary.hasPickup && pickupLocations.length > 0 ? (
                  <div className={styles.pickupSection}>
                    <p className={styles.deliveryAddressesHeading}>
                      Entregas en sucursal
                      <span className={styles.deliveryAddressesCount}>
                        {pickupLocations.length}
                      </span>
                    </p>
                    <div className={styles.deliveryScroller}>
                      <div className={styles.deliveryFadeLeft} aria-hidden />
                      <div className={styles.deliveryFadeRight} aria-hidden />
                      <div className={styles.deliveryAddressGrid}>
                        {pickupLocations.map((location, index) => (
                          <article
                            key={location.idShipment}
                            id={`delivery-shipment-${location.idShipment}`}
                            className={`${styles.addressCard} ${styles.pickupCard}`}
                          >
                            <div className={styles.addressCardHeader}>
                              <span
                                className={`${styles.badge} ${styles.badgePickup}`}
                              >
                                Entregado en sucursal
                                {pickupLocations.length > 1
                                  ? ` ${index + 1}`
                                  : ""}
                              </span>
                            </div>
                            <p className={styles.addressCardLine}>
                              {location.branchName}
                            </p>
                            {location.products.length > 0 ? (
                              <div className={styles.addressCardProducts}>
                                <p className={styles.addressCardProductsLabel}>
                                  {location.products.length === 1
                                    ? "Producto"
                                    : `Productos (${location.products.length})`}
                                </p>
                                <ul className={styles.addressCardProductsList}>
                                  {location.products.map((product) => (
                                    <li
                                      key={product.idSale}
                                      title={
                                        product.quantity > 1
                                          ? `${product.name} · x${product.quantity}`
                                          : product.name
                                      }
                                    >
                                      {product.name}
                                      {product.quantity > 1
                                        ? ` · x${product.quantity}`
                                        : ""}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}
                          </article>
                        ))}
                      </div>
                      {pickupLocations.length > 1 ? (
                        <p className={styles.scrollHint}>
                          Desliza horizontalmente para ver más entregas
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {deliverySummary.hasDigital && digitalDeliveries.length > 0 ? (
                  <div className={styles.pickupSection}>
                    <p className={styles.deliveryAddressesHeading}>
                      Entrega digital
                      <span className={styles.deliveryAddressesCount}>
                        {digitalDeliveries.length}
                      </span>
                    </p>
                    <div className={styles.deliveryScroller}>
                      <div className={styles.deliveryFadeLeft} aria-hidden />
                      <div className={styles.deliveryFadeRight} aria-hidden />
                      <div className={styles.deliveryAddressGrid}>
                        {digitalDeliveries.map((delivery, index) => (
                          <article
                            key={delivery.idShipment}
                            id={`delivery-shipment-${delivery.idShipment}`}
                            className={`${styles.addressCard} ${styles.pickupCard}`}
                          >
                            <div className={styles.addressCardHeader}>
                              <span
                                className={`${styles.badge} ${styles.badgePickup}`}
                              >
                                Licencia digital
                                {digitalDeliveries.length > 1
                                  ? ` ${index + 1}`
                                  : ""}
                              </span>
                              <div className={styles.headerPills}>
                                <span className={styles.methodPill}>
                                  Entrega digital
                                </span>
                              </div>
                            </div>
                            <p className={styles.addressCardLine}>
                              <MdEmail
                                size={18}
                                style={{
                                  display: "inline",
                                  verticalAlign: "middle",
                                  marginRight: 6,
                                }}
                              />
                              Correo de entrega:{" "}
                              <strong>
                                {customerEmail || "de tu cuenta"}
                              </strong>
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
                              sx={{ mt: 1, borderRadius: "10px" }}
                            >
                              {delivery.status === "enviado" ||
                              delivery.status === "entregado"
                                ? "Ya enviamos la información de tu licencia a ese correo. Revisa también spam o correo no deseado."
                                : dataSalesByUser.status === "paid"
                                  ? "Pago confirmado. El equipo PCInbox te enviará la información de activación a ese correo. Revisa también spam o no deseado."
                                  : "Cuando se confirme el pago de esta orden, el equipo PCInbox enviará la información de tu licencia a ese correo."}
                            </Alert>
                            {delivery.products.length > 0 ? (
                              <div className={styles.addressCardProducts}>
                                <p className={styles.addressCardProductsLabel}>
                                  {delivery.products.length === 1
                                    ? "Producto"
                                    : `Productos (${delivery.products.length})`}
                                </p>
                                <ul className={styles.addressCardProductsList}>
                                  {delivery.products.map((product) => (
                                    <li
                                      key={product.idSale}
                                      title={
                                        product.quantity > 1
                                          ? `${product.name} · x${product.quantity}`
                                          : product.name
                                      }
                                    >
                                      {product.name}
                                      {product.quantity > 1
                                        ? ` · x${product.quantity}`
                                        : ""}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}
                          </article>
                        ))}
                      </div>
                      {digitalDeliveries.length > 1 ? (
                        <p className={styles.scrollHint}>
                          Desliza horizontalmente para ver más entregas
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            <section
              id={LIST_RESULTS_HEADER_ID}
              className={`${styles.card} ${styles.productsCard}`}
            >
              <div className={`${styles.cardHeaderDark} ${styles.stickyCardHeader}`}>
                <h2 className={styles.cardHeaderTitle}>
                  <Package size={20} />
                  Productos del pedido
                </h2>
                {productsCount > 0 ? (
                  <span className={styles.cardHeaderCount}>{productsCount}</span>
                ) : null}
              </div>

              {productsLoading ? (
                <div className={styles.productsLoading}>
                  <MdAutorenew size={22} className="the-spinner" />
                  <span>Cargando productos...</span>
                </div>
              ) : null}

              <div
                className={`${styles.productsList} ${
                  productsLoading ? styles.productsListLoading : ""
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

                  return (
                  <article
                    key={product.idSale ?? indexProduct}
                    className={styles.productItem}
                  >
                    <div className={styles.productRow}>
                      <div className={styles.productImageWrap}>
                        <ImgWithFallback
                          src={
                            product.products?.image_url?.length > 0
                              ? product.products.image_url[0]
                              : "/imagen-no-encontrada.png"
                          }
                          alt={product.products?.name || "Producto"}
                          className={styles.productImage}
                          loading="lazy"
                        />
                      </div>

                      <div className={styles.productContent}>
                        <button
                          type="button"
                          className={`${styles.productDeliveryBadge} ${
                            deliveryInfo.kind === "home"
                              ? styles.productDeliveryHome
                              : deliveryInfo.kind === "pickup"
                                ? styles.productDeliveryPickup
                                : deliveryInfo.kind === "digital"
                                  ? styles.productDeliveryDigital
                                  : styles.productDeliveryUnknown
                          }`}
                          onClick={() =>
                            scrollToDeliveryAnchor(
                              deliveryInfo.anchorId,
                              styles.deliveryHighlight,
                            )
                          }
                          disabled={!deliveryInfo.anchorId}
                          title={
                            deliveryInfo.anchorId
                              ? "Ver detalle de entrega"
                              : undefined
                          }
                        >
                          <span className={styles.productDeliveryBadgeIcon}>
                            <DeliveryKindIcon kind={deliveryInfo.kind} />
                          </span>
                          <span className={styles.productDeliveryBadgeText}>
                            <span className={styles.productDeliveryType}>
                              {deliveryInfo.typeLabel}
                            </span>
                            <span className={styles.productDeliveryDetail}>
                              {deliveryInfo.detailLabel}
                            </span>
                          </span>
                        </button>

                        <h3
                          className={styles.productName}
                          title={product.products?.name || undefined}
                          onClick={() =>
                            onRouterLink(
                              `/detailsProduct/${product.products?.idProduct}`,
                            )
                          }
                        >
                          {product.products?.name}
                        </h3>

                        <div className={styles.productMetaGrid}>
                          <div className={styles.metaChip}>
                            <span className={styles.metaChipLabel}>
                              Cantidad
                            </span>
                            <span className={styles.metaChipValue}>
                              {product.quantity}{" "}
                              {product.quantity > 1 ? "unidades" : "unidad"}
                            </span>
                          </div>

                          {product.shipStatus ? (
                            <div className={styles.metaChip}>
                              <span className={styles.metaChipLabel}>
                                {shipStatusChangedAtLabel(product.shipStatus)}
                              </span>
                              <span className={styles.metaChipValue}>
                                {formatShipStatusChangedAt(
                                  product.statusChangedAt,
                                ) || "Pendiente"}
                              </span>
                            </div>
                          ) : null}

                          <div className={styles.metaChipBlue}>
                            <span className={styles.metaChipLabel}>
                              Precio unitario
                            </span>
                            <span className={styles.metaChipValueBlue}>
                              {formatCurrency(Number(product.total))}
                            </span>
                          </div>

                          <div className={styles.metaChipRed}>
                            <span className={styles.metaChipLabelLight}>
                              Total
                            </span>
                            <span className={styles.metaChipValueLight}>
                              {formatCurrency(
                                Number(product.quantity) *
                                  Number(product.total),
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                  );
                })}
              </div>

              {salesTotalPages > 1 ? (
                <div className={styles.productsPagination}>
                  <p className={styles.productsPaginationMeta}>
                    Mostrando{" "}
                    {(currentSalesPage - 1) * ORDER_SALES_PAGE_SIZE + 1}-
                    {Math.min(
                      currentSalesPage * ORDER_SALES_PAGE_SIZE,
                      productsCount,
                    )}{" "}
                    de {productsCount} productos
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

          <aside className={styles.sideColumn}>
            <section className={styles.summaryCard}>
              <div className={styles.cardHeaderDark}>
                <h2 className={styles.cardHeaderTitle}>Resumen del pedido</h2>
              </div>

              <div className={styles.summaryBody}>
                <div
                  className={
                    isCancelled ? styles.statusBoxCancelled : styles.statusBox
                  }
                >
                  <div className={styles.statusHeader}>
                    <CheckCircle2
                      size={20}
                      color={isCancelled ? "#bb3d4b" : "#16a34a"}
                    />
                    <p className={styles.statusTitle}>Estado del pedido</p>
                  </div>
                  <p
                    className={
                      isCancelled
                        ? styles.statusValueCancelled
                        : styles.statusValue
                    }
                  >
                    {isCancelled ? "Cancelado" : "Pagado"}
                  </p>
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
                      aria-label={refundNotice.title}
                    >
                      <span className={styles.refundCalloutIcon} aria-hidden>
                        <RefundIcon size={18} strokeWidth={2.25} />
                      </span>
                      <div className={styles.refundCalloutBody}>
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
                    <aside className={styles.cancelReasonCallout} role="note">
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
                  <p className={styles.infoLabel}>Método de pago</p>
                  <div className={styles.paymentBox}>
                    <div className={styles.paymentRow}>
                      <div className={styles.paymentIconWrap}>
                        {dataSalesByUser.pay_method === "tarjeta_de_debito" ||
                        dataSalesByUser.pay_method === "tarjeta_de_credito" ? (
                          <CreditCard size={20} color="#6b7280" />
                        ) : dataSalesByUser.pay_method ===
                          "transferencia_bancaria" ? (
                          <MdAccountBalance size={20} color="#6b7280" />
                        ) : (
                          <MdMoney size={20} color="#6b7280" />
                        )}
                      </div>
                      <span className={styles.paymentLabel}>{payLabel}</span>
                    </div>
                  </div>
                </div>

                {costBreakdown &&
                (costBreakdown.shippingTotal > 0 ||
                  costBreakdown.insuranceTotal > 0) ? (
                  <div className={styles.costBreakdownList}>
                    <div className={styles.costBreakdownRow}>
                      <span>Subtotal productos</span>
                      <span>
                        {formatCurrency(costBreakdown.productsSubtotal)}
                      </span>
                    </div>
                    {costBreakdown.shippingTotal > 0 ? (
                      <div className={styles.costBreakdownRow}>
                        <span>Costo Envío</span>
                        <span>
                          {formatCurrency(costBreakdown.shippingTotal)}
                        </span>
                      </div>
                    ) : null}
                    {costBreakdown.insuranceTotal > 0 ? (
                      <div className={styles.costBreakdownRow}>
                        <span>Costo Seguro</span>
                        <span>
                          {formatCurrency(costBreakdown.insuranceTotal)}
                        </span>
                      </div>
                    ) : null}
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
                  <span className={styles.totalIconWrap} aria-hidden>
                    <Package size={22} color="white" />
                  </span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>

      <div className={styles.mobileTotalDock} aria-label="Total del pedido">
        <div className={styles.mobileTotalDockInner}>
          <div>
            <p className={styles.mobileTotalLabel}>Total pagado</p>
            <p className={styles.mobileTotalValue}>
              {formatCurrency(grandTotal)}
            </p>
          </div>
          <span className={styles.mobileTotalStatus}>
            {isCancelled ? "Cancelado" : "Pagado"}
          </span>
        </div>
      </div>
    </div>
  );
};

export default DetallesPedido;
