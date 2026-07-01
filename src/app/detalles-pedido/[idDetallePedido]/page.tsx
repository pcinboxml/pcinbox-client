"use client";

import styles from "./detallesPedido.module.css";
import useService from "../../services/useService";
import useDetallesPedido from "./useDetallesPedido";
import { useEffect } from "react";
import { useParams } from "next/navigation";
import { Alert } from "@mui/material";
import {
  Calendar,
  CreditCard,
  MapPin,
  Package,
  Truck,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { MdAccountBalance, MdAutorenew, MdMoney } from "react-icons/md";
import {
  getOrderDetailHeader,
  isPickupOrder,
  resolveOrderDetailMode,
} from "../../utils/orderDetailHelpers";
import {
  formatPaymentMethodLabel,
  getCancelRefundMessage,
} from "../../utils/historyPaymentMessages";

const DetallesPedido = () => {
  const { formatCurrency, onRouterLink } = useService();
  const { dataSalesByUser, loading, handleGetSalesByUser } = useDetallesPedido();

  const router = useParams();
  const { idDetallePedido } = router;

  useEffect(() => {
    if (idDetallePedido) {
      handleGetSalesByUser(idDetallePedido);
    }
  }, [idDetallePedido]);

  const detailMode = resolveOrderDetailMode(dataSalesByUser);
  const header = detailMode ? getOrderDetailHeader(detailMode) : null;
  const isCancelled = detailMode === "cancelled";
  const isPickup = isPickupOrder(dataSalesByUser);

  const orderTotal =
    dataSalesByUser?.sales?.reduce(
      (acc, sale) => acc + Number(sale.quantity) * Number(sale.total),
      0,
    ) ?? 0;

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <MdAutorenew size={24} className="the-spinner" />
        Cargando detalles del pedido...
      </div>
    );
  }

  if (!dataSalesByUser || !detailMode || !header) {
    return (
      <div className={styles.emptyState}>
        <Alert severity="info" className={styles.emptyAlert}>
          Los detalles están disponibles cuando el pedido fue entregado,
          completado o cancelado.
        </Alert>
      </div>
    );
  }

  const shipment = dataSalesByUser.shipments?.[0];
  const address = shipment?.addresses;

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <button
          type="button"
          className={styles.backLink}
          onClick={() => onRouterLink("/historial-de-compras")}
        >
          <ArrowLeft size={16} />
          Volver a mis compras
        </button>

        <header className={styles.hero}>
          <div className={styles.heroGlowTop} aria-hidden />
          <div className={styles.heroGlowBottom} aria-hidden />

          <div className={styles.heroContent}>
            <div className={styles.heroTop}>
              <div className={styles.heroIconWrap}>
                <Package size={32} color="white" />
              </div>
              <div>
                <p className={styles.heroLabel}>{header.label}</p>
                <h1 className={styles.heroTitle}>#{idDetallePedido}</h1>
              </div>
            </div>

            <p className={styles.heroSubtitle}>
              <CheckCircle2
                size={20}
                color={isCancelled ? "#fecaca" : "#86efac"}
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <span>{header.subtitle}</span>
            </p>
          </div>
        </header>

        <div className={styles.grid}>
          <div className={styles.mainColumn}>
            <section className={styles.card}>
              <div className={styles.cardBody}>
                <div className={styles.infoGrid}>
                  <div className={styles.infoBlock}>
                    <div className={styles.infoRow}>
                      <div className={`${styles.infoIcon} ${styles.infoIconBlue}`}>
                        <Calendar size={20} />
                      </div>
                      <div>
                        <p className={styles.infoLabel}>Fecha de compra</p>
                        <p className={styles.infoValue}>
                          {new Date(dataSalesByUser.createdAt).toLocaleString(
                            "es-MX",
                            { dateStyle: "medium", timeStyle: "short" },
                          )}
                        </p>
                      </div>
                    </div>

                    <div className={styles.infoRow}>
                      <div className={`${styles.infoIcon} ${styles.infoIconGreen}`}>
                        <Truck size={20} />
                      </div>
                      <div>
                        <p className={styles.infoLabel}>
                          Fecha de {isCancelled ? "cancelación" : "entrega"}
                        </p>
                        <p className={styles.infoValue}>
                          {new Date(
                            isCancelled
                              ? dataSalesByUser.updatedAt
                              : shipment?.lastUpdated || shipment?.createdAt,
                          ).toLocaleString("es-MX", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className={styles.infoRow}>
                    <div className={`${styles.infoIcon} ${styles.infoIconPurple}`}>
                      <MapPin size={20} />
                    </div>
                    <div className={styles.deliverySection}>
                      <p className={styles.infoLabel}>Tipo de entrega</p>

                      {!isPickup ? (
                        dataSalesByUser.shipments?.length > 0 ? (
                          <>
                            <span className={`${styles.badge} ${styles.badgeHome}`}>
                              Se entregó a domicilio
                            </span>
                            <div className={styles.detailBox}>
                              <p className={styles.detailBoxTitle}>
                                Dirección de entrega
                              </p>
                              <p className={styles.detailBoxText}>
                                {address?.street} #{address?.noExt}
                                {address?.noInt ? ` Int. ${address.noInt}` : ""}
                              </p>
                              <p className={styles.detailBoxText}>
                                {address?.cologne}, CP {address?.postalCode}
                              </p>
                              <p className={styles.detailBoxTextStrong}>
                                {address?.city}, {address?.state}
                              </p>
                            </div>
                          </>
                        ) : null
                      ) : (
                        <>
                          <span className={`${styles.badge} ${styles.badgePickup}`}>
                            {dataSalesByUser.shipments?.some(
                              (s) => s.status === "disponible",
                            )
                              ? "Disponible en sucursal"
                              : "Recogido en sucursal"}
                          </span>
                          <div className={styles.detailBox}>
                            <p className={styles.detailBoxTitle}>Sucursal</p>
                            <p className={styles.detailBoxTextStrong}>
                              PCinBOX León
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeaderDark}>
                <h2 className={styles.cardHeaderTitle}>
                  <Package size={20} />
                  Productos del pedido
                </h2>
              </div>

              {dataSalesByUser.sales?.map((product, indexProduct) => (
                <article
                  key={product.idSale ?? indexProduct}
                  className={styles.productItem}
                >
                  <div className={styles.productRow}>
                    <div className={styles.productImageWrap}>
                      <img
                        src={
                          product.products?.image_url?.length > 0
                            ? product.products.image_url[0]
                            : "/user.jpeg"
                        }
                        alt={product.products?.name || "Producto"}
                        className={styles.productImage}
                        loading="lazy"
                      />
                    </div>

                    <div className={styles.productContent}>
                      <h3
                        className={styles.productName}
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
                          <span className={styles.metaChipLabel}>Cantidad</span>
                          <span className={styles.metaChipValue}>
                            {product.quantity}{" "}
                            {product.quantity > 1 ? "unidades" : "unidad"}
                          </span>
                        </div>

                        <div className={styles.metaChipBlue}>
                          <span className={styles.metaChipLabel}>Precio unitario</span>
                          <span className={styles.metaChipValueBlue}>
                            {formatCurrency(Number(product.total))}
                          </span>
                        </div>

                        <div className={styles.metaChipRed}>
                          <span className={styles.metaChipLabelLight}>Total</span>
                          <span className={styles.metaChipValueLight}>
                            {formatCurrency(
                              Number(product.quantity) * Number(product.total),
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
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
                  {isCancelled ? (
                    <p className={styles.statusNote}>
                      {getCancelRefundMessage(dataSalesByUser.pay_method)}
                    </p>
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
                      <span className={styles.paymentLabel}>
                        {dataSalesByUser.pay_method === "tarjeta_de_debito"
                          ? "Tarjeta de Débito"
                          : dataSalesByUser.pay_method === "tarjeta_de_credito"
                            ? "Tarjeta de Crédito"
                            : dataSalesByUser.pay_method ===
                                "transferencia_bancaria"
                              ? "Transferencia bancaria"
                              : formatPaymentMethodLabel(
                                  dataSalesByUser.pay_method,
                                )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.totalSection}>
                  <div className={styles.totalBox}>
                    <div>
                      <p className={styles.totalLabel}>Total pagado</p>
                      <p className={styles.totalValue}>
                        {formatCurrency(orderTotal)}
                      </p>
                    </div>
                    <span className={styles.totalEmoji} aria-hidden>
                      💰
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default DetallesPedido;
