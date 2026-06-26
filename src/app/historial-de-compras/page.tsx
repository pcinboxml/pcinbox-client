"use client";

import { useEffect } from "react";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import style from "./historial-de-compras.module.css";
import useHistorialDeCompras from "./useHistorialCompras";
import { Alert } from "@mui/material";
import useService from "../services/useService";
import { MdLocationOn } from "react-icons/md";
import { useTheContext } from "../services/globalContext";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import PaginationSection from "../components/pagination/PaginationSection";
import { useListViewRestore } from "../components/pagination/useListViewRestore";
import { usePaginationScroll } from "../components/pagination/usePaginationScroll";

const HISTORIAL_ITEMS_ANCHOR = "historial-compras-items";
const HISTORIAL_SESSION_KEY = "historial-de-compras";

const HistoryShop = () => {
  const {
    dataHistoryCompras,
    initDataHistory,
    dataFilter,
    showModal,
    showUbicationStore,
    updateFilter,
    setDataHistoryCompras,
    loading,
    errorMsg,
    page,
    totalPages,
    totalItems,
    handleChangePage,
  } = useHistorialDeCompras();
  const { formatCurrency, onRouterLink } = useService();
  const { isAuthenticated } = useAuthGuard();
  const { socketPagos } = useTheContext();

  useListViewRestore(HISTORIAL_SESSION_KEY, !loading);
  usePaginationScroll(HISTORIAL_ITEMS_ANCHOR, page, !loading);

  useEffect(() => {
    if (isAuthenticated) {
      initDataHistory();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!socketPagos.current) return;

    const socket = socketPagos.current;

    const handler = (data: any) => {
      setDataHistoryCompras((prev) => {
        return prev.map((item) => {
          if (item.idOrder === data.idOrder) {
            return {
              ...item,
              products: item.products?.map((product) => {
                if (product?.idShipment === data?.idShipment) {
                  return {
                    ...product,
                    statusShip: data?.status,
                  };
                }
                return product;
              }),
            };
          }
          return item;
        });
      });
    };

    socket.on("changeStatusShipment", handler);

    return () => {
      socket.off("changeStatusShipment", handler);
    };
  }, [socketPagos.current]);

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return null;
  }

  const getStatusClass = (statusShip?: string) => {
    if (statusShip === "procesando") return style.statusProcessing;
    if (statusShip === "enviado") return style.statusShipped;
    if (statusShip === "cancelado") return style.statusCancelled;
    if (statusShip === "entregado" || statusShip === "disponible") {
      return style.statusDelivered;
    }
    return "";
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

        <div className={style.filtersCard}>
          <div
            className={style.filtersGrid}
            style={{ gap: "20px 24px" }}
          >
            <div
              className={style.filterGroup}
              style={{ gap: "8px", padding: "0 4px 0 0" }}
            >
              <label
                htmlFor="state"
                className={style.filterLabel}
                style={{ margin: 0, padding: 0 }}
              >
                Estado del pedido
              </label>
              <select
                className={style.filterControl}
                id="state"
                value={dataFilter.status}
                style={{ padding: "10px 12px", margin: 0 }}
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

            <div
              className={style.filterGroup}
              style={{ gap: "8px", padding: "0 8px" }}
            >
              <span
                className={style.filterLabel}
                style={{ margin: 0, padding: 0 }}
              >
                Período
              </span>
              <div
                className={style.dateRange}
                style={{ gap: "10px", margin: 0, padding: 0 }}
              >
                <input
                  type="date"
                  className={style.filterControl}
                  value={dataFilter.startDate || ""}
                  style={{ padding: "10px 12px", margin: 0 }}
                  onChange={(e) =>
                    updateFilter({ startDate: e.target.value })
                  }
                />
                <span
                  className={style.dateSeparator}
                  style={{ margin: "0 4px", padding: 0 }}
                >
                  a
                </span>
                <input
                  type="date"
                  className={style.filterControl}
                  value={dataFilter.endDate || ""}
                  style={{ padding: "10px 12px", margin: 0 }}
                  onChange={(e) =>
                    updateFilter({ endDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div
              className={`${style.filterGroup} ${style.filterGroupSearch}`}
              style={{ gap: "8px", padding: "0 0 0 4px" }}
            >
              <label
                htmlFor="searchProduct"
                className={style.filterLabel}
                style={{ margin: 0, padding: 0 }}
              >
                Buscar producto
              </label>
              <input
                id="searchProduct"
                type="text"
                className={style.filterControl}
                placeholder="Nombre del producto..."
                value={dataFilter.searchProduct}
                style={{ padding: "10px 14px", margin: 0 }}
                onChange={(e) =>
                  updateFilter({
                    searchProduct: e.target.value.trim(),
                  })
                }
              />
            </div>
          </div>
        </div>

        {errorMsg ? (
          <Alert severity="error" className="my-3" sx={{ borderRadius: "12px" }}>
            {errorMsg}
          </Alert>
        ) : null}

        {!loading && totalItems > 0 ? (
          <p className={style.resultsMeta}>
            Mostrando página {page} de {totalPages} · {totalItems} compra
            {totalItems !== 1 ? "s" : ""} en total
          </p>
        ) : null}

        <PaginationSection
          count={totalPages}
          page={page}
          onChange={handleChangePage}
          anchorId={HISTORIAL_ITEMS_ANCHOR}
          listClassName={style.orderList}
        >
          {loading ? (
            <AccountLoading label="Cargando compras..." />
          ) : dataHistoryCompras && dataHistoryCompras.length > 0 ? (
            dataHistoryCompras.map((historyCompra) => (
              <article className={style.orderCard} key={historyCompra.idOrder}>
                <div className={style.orderHeader}>
                  <div className={style.orderHeaderTop}>
                    <div>
                      <div className={style.orderNumber}>
                        Orden #{historyCompra.idOrder}
                        <span className={style.orderBadge}>
                          {historyCompra.products?.length || 0} producto
                          {(historyCompra.products?.length || 0) !== 1
                            ? "s"
                            : ""}
                        </span>
                      </div>
                      <div className={style.orderDate}>
                        Compra realizada el{" "}
                        {new Date(
                          historyCompra?.updatedAt ||
                            historyCompra?.createdAt,
                        ).toLocaleString("es-MX", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </div>
                    </div>

                    <div className={style.contentHeaderCard}>
                      {(historyCompra?.payment_method == "tarjeta_de_debito" ||
                        historyCompra?.payment_method ==
                          "tarjeta_de_credito") &&
                      historyCompra?.products[0]?.statusShip == "cancelado" ? (
                        <p className={style.refundNote}>
                          Tu reembolso se reflejará de 5 a 10 días hábiles
                        </p>
                      ) : historyCompra?.payment_method ==
                          "transferencia_bancaria" &&
                        historyCompra?.products[0]?.statusShip ==
                          "cancelado" ? (
                        <p className={style.refundNote}>
                          Comunícate con la sucursal{" "}
                          <strong>PCInbox</strong> para solicitar el reembolso
                          de tu pedido.
                        </p>
                      ) : null}

                      {(() => {
                        const isCancelled =
                          historyCompra?.products?.some(
                            (item) => item?.statusShip === "cancelado",
                          ) ?? false;

                        if (isCancelled) {
                          return null;
                        }

                        if (historyCompra?.canCancel === false) {
                          return (
                            <p className={style.refundNote}>
                              {historyCompra.cancelReason ||
                                "Esta compra ya no puede cancelarse."}
                            </p>
                          );
                        }

                        const canCancelOrder =
                          historyCompra?.canCancel ??
                          !historyCompra?.products?.some((item) =>
                            ["entregado", "cancelado", "disponible", "enviado"].includes(
                              item?.statusShip,
                            ),
                          );

                        if (!canCancelOrder) {
                          return null;
                        }

                        return (
                          <div className="flex flex-col items-end gap-2">
                            {historyCompra.hasTechsmartProducts &&
                            historyCompra.hoursRemaining != null ? (
                              <p className={style.refundNote}>
                                Productos TechSmart: puedes cancelar dentro de{" "}
                                {historyCompra.hoursRemaining}{" "}
                                {historyCompra.hoursRemaining === 1
                                  ? "hora"
                                  : "horas"}
                                .
                              </p>
                            ) : null}
                            <button
                              onClick={() => showModal(historyCompra)}
                              className={style.cancelBtn}
                            >
                              Cancelar compra
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                <div className={style.orderItems}>
                  {(historyCompra.products || []).map((d, indexD: number) => {
                    const address =
                      historyCompra.products?.[indexD]?.address;
                    const imageSrc =
                      d?.image_url && Array.isArray(d.image_url)
                        ? d.image_url[0]
                        : typeof d?.image_url === "string"
                          ? d.image_url
                          : "/user.jpeg";

                    return (
                      <div className={style.item} key={`${historyCompra.idOrder}-${indexD}`}>
                        <img
                          src={imageSrc}
                          alt={d?.name || "Producto"}
                          className={style.itemImage}
                          loading="lazy"
                        />
                        <div className={style.itemDetails}>
                          <div className={style.itemName}>
                            {d?.name || "Producto"}
                          </div>
                          {d?.description ? (
                            <div className={style.itemVariant}>
                              {d.description}
                            </div>
                          ) : null}

                          {d.statusShip === "disponible" && (
                            <Alert severity="success" sx={{ borderRadius: "10px" }}>
                              Ya puedes recoger este producto en la sucursal
                              PCinBOX-LEON
                            </Alert>
                          )}

                          <div className={style.itemMeta}>
                            <div className={style.itemVariant}>
                              {address ? (
                                <div>
                                  <strong>Dirección de envío:</strong>
                                  <div>{address.street}</div>
                                  <div>{address.cologne}</div>
                                  <div>
                                    {address.city}, {address.state}{" "}
                                    {address.postalCode}
                                  </div>
                                  <div>{address.country}</div>
                                </div>
                              ) : (
                                <span>
                                  Recoger en Sucursal PCinBOX-LEÓN
                                  <a
                                    onClick={() => {
                                      showUbicationStore(String("PCinBOX-León"));
                                    }}
                                    className={style.locationLink}
                                  >
                                    <MdLocationOn size={18} />
                                    Ver ubicación
                                  </a>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className={style.itemMeta}>
                            <div className={style.itemQuantity}>
                              Cantidad: {d.quantity}
                            </div>
                            <div className={style.itemPrice}>
                              {formatCurrency(
                                Number(d.price) * Number(d.quantity),
                              )}
                            </div>
                          </div>

                          <div className={style.itemMeta}>
                            <span
                              className={`${style.status} ${getStatusClass(d.statusShip)}`}
                            >
                              {(d?.statusShip || "procesando").toUpperCase()}
                            </span>
                          </div>

                          {d.status === "paid" &&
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

                <div className={style.orderActions}>
                  <button
                    type="button"
                    className={style.detailBtn}
                    onClick={() =>
                      onRouterLink(
                        `/detalles-pedido/${historyCompra.idOrder}`,
                      )
                    }
                  >
                    Ver detalles
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className={style.emptyState}>
              <p className={style.emptyStateTitle}>
                No hay compras para mostrar
              </p>
              <p>
                Ajusta los filtros o realiza tu primera compra en PCInbox
              </p>
            </div>
          )}
        </PaginationSection>
      </div>
    </section>
  );
};

export default HistoryShop;
