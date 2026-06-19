"use client";

import { MdAutorenew } from "react-icons/md";
import Table from "../components/table/Table";
import TimelineComponent from "../components/timeline/TimelineComponent";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import useResumen from "./useResumen";
import { Alert, Checkbox, FormControlLabel } from "@mui/material";
import { useEffect } from "react";
import { CheckoutStep, checkoutRoutes } from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import style from "./resumen.module.css";
import useCheckoutQuote from "../hooks/useCheckoutQuote";
import useCheckoutDeliveryValidation from "../hooks/useCheckoutDeliveryValidation";
import { getApiDataPurchase } from "../utils/checkoutPersistence";

const Resumen = () => {
  useCheckoutGuard(CheckoutStep.RESUMEN);

  const { dataCart, buyNowProduct, hasToken, setDataModal } = useTheContext();
  const { checkoutMode } = useStorage();
  const {
    onRouterLink,
    formatCurrency,
    productsToShow,
  } = useService();
  const { progressPay2 } = useStorage();
  const { quote, loadingQuote, quoteError, fetchQuote } = useCheckoutQuote();
  const {
    rows,
    columns,
    loadingCreateOrder,
    totalPagar,
    selectedFactura,
    handleCreateOrder,
    handleSelectedFactura,
  } = useResumen(quote.productSubtotal);
  const {
    valid: deliveryValid,
    issues: deliveryIssues,
    needsReconfigureDelivery,
    groups: deliveryGroups,
  } = useCheckoutDeliveryValidation();

  const costoTotalEnvio = quote.shippingTotal + quote.insuranceTotal;
  const hasValidQuote =
    !quoteError && !loadingQuote && quote.grandTotal > 0;
  const canConfirmPayment =
    hasValidQuote && deliveryValid && !needsReconfigureDelivery;
  const totalConEnvio = hasValidQuote ? quote.grandTotal : 0;
  // const productsToShow =
  //   checkoutMode === "buy_now" && buyNowProduct != null
  //     ? [buyNowProduct]
  //     : dataCart;

  // useEffect(() => {
  //   if (!dataCart?.length) {
  //     setEnvio(0);
  //     return;
  //   }

  //   const optionSend = progressPay?.optionSend?.name;

  //   // Si aún no está definido, no calcules nada
  //   if (!optionSend) return;

  //   // Entrega en sucursal
  //   if (totalPagar <= 1000 || optionSend === "sucursal") {
  //     setEnvio(0);
  //     return;
  //   }

  //   if (optionSend === "paqueteexpress" && tarifasPaqueteExpress?.length > 0) {
  //     const pesoTotal = dataCart.reduce(
  //       (total, product) => total + calcPesoVolumetrico(product),
  //       0,
  //     );

  //     const tarifa = tarifasPaqueteExpress.find(
  //       (t) => pesoTotal >= t.de && pesoTotal <= t.a,
  //     );

  //     setEnvio(tarifa?.price ?? 0);
  //   }
  // }, [
  //   progressPay?.optionSend?.name,
  //   dataCart,
  //   tarifasPaqueteExpress,
  //   totalPagar,
  // ]);

  // useEffect(() => {
  //   const pesoTotal = calcPesoPaquetExpress(dataCart).reduce(
  //     (acc, item) => acc + (item?.pesoVolumetrico ?? 0),
  //     0,
  //   );

  //   const pesoRedondeado = Math.ceil(pesoTotal);

  //   const tarifa = tarifasPaqueteExpress.find(
  //     (t) => pesoRedondeado >= t.de && pesoRedondeado <= t.a,
  //   );

  //   const precio = tarifa?.price ?? 0;

  //   console.log(precio);
  // }, [dataCart]);

  useEffect(() => {
    if (productsToShow?.length && progressPay2?.dataPurchase) {
      fetchQuote(
        productsToShow,
        getApiDataPurchase(
          progressPay2.dataPurchase as Record<string, unknown>,
        ),
      );
    }
  }, [productsToShow, progressPay2?.dataPurchase, fetchQuote]);

  return (
    <section>
      {productsToShow && productsToShow.length > 0 ? ( //Antes dataCart
        <>
          <TimelineComponent activeStep={3} />
          <div className="container-tabla  w-[90%] mx-auto my-3">
            <div
              className="header-container-tabla w-[100%] p-2 bg-[#666666] flex items-center"
              style={{
                borderTopLeftRadius: "10px",
                borderTopRightRadius: "10px",
              }}
            >
              <img
                src="/logo_blanco_pcinbox.png"
                width={70}
                height={70}
                style={{ objectFit: "contain", marginLeft: "10px" }}
                loading="lazy"
              />

              <span className="text-[white] mx-2"> | RESUMEN</span>
            </div>

            <div className="grid grid-cols-[1fr]">
              <Table rowsDataGrid={rows} columnsDataGrid={columns} />
            </div>

            {quoteError ? (
              <Alert severity="error" className="mt-2">
                {quoteError} No puedes confirmar la compra hasta obtener una
                cotización válida del servidor.
              </Alert>
            ) : null}

            {needsReconfigureDelivery ? (
              <Alert severity="warning" className="mt-2">
                Tu carrito cambió (otro proveedor, sucursal, producto o
                cantidad). Debes volver a{" "}
                <button
                  type="button"
                  className="underline font-semibold"
                  onClick={() => {
                    localStorage.setItem(
                      "checkout_step",
                      String(CheckoutStep.OPCIONES_ENTREGA),
                    );
                    onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
                  }}
                >
                  opciones de entrega
                </button>{" "}
                antes de pagar.
              </Alert>
            ) : null}

            {!deliveryValid && deliveryIssues.length > 0 ? (
              <Alert severity="warning" className="mt-2">
                <strong>Falta configurar entrega por grupo:</strong>
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  {deliveryIssues.map((issue) => (
                    <li key={`${issue.code}-${issue.groupKey}`}>
                      {issue.message}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="mt-3 underline font-semibold block"
                  onClick={() => {
                    localStorage.setItem(
                      "checkout_step",
                      String(CheckoutStep.OPCIONES_ENTREGA),
                    );
                    onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
                  }}
                >
                  Configurar opciones de entrega
                </button>
              </Alert>
            ) : null}

            {deliveryGroups.length > 1 && deliveryValid ? (
              <Alert severity="info" className="mt-2">
                Tu pedido incluye {deliveryGroups.length} grupos de entrega
                (distintos proveedores o sucursales). Cada uno tiene su método
                configurado correctamente.
              </Alert>
            ) : null}

            <div className="w-full mt-2 grid grid-cols-[4fr_1fr]">
              <div className="flex flex-col justify-center items-end pr-2 gap-2">
                <span className="text-[#808080] text-sm">Envío: </span>

                <span className="text-[#808080] text-sm">Tipo de pago:</span>
              </div>

              <div className="flex flex-col justify-end items-center gap-2">
                <span className="text-[#808080] text-sm">
                  {/* {formatCurrency(envio)} */}
                  {productsToShow //Antes dataCart
                    ? formatCurrency(Number(costoTotalEnvio))
                    : null}
                </span>

                <span className="text-[#808080] text-sm">
                  {progressPay2.pay?.name == "tarjeta_debito_credito"
                    ? "Tarjeta Crédito/Débito"
                    : progressPay2.pay?.name == "transferencia"
                      ? "Transferencia"
                      : progressPay2.pay?.name == "efectivo_al_recoger"
                        ? "Efectivo en sucursal"
                        : progressPay2.pay?.name == "tarjeta_al_recoger"
                          ? "Tarjeta Crédito/Débito en sucursal"
                          : progressPay2.pay?.name == "efectivo"
                            ? "Efectivo (OXXO)"
                            : progressPay2.pay?.name == "mercadopago"
                              ? "Mercado Pago"
                              : progressPay2.pay?.name}
                </span>
              </div>
            </div>
            <hr />

            <div className="w-full grid grid-cols-[4fr_1fr]">
              <div className="flex flex-col justify-center items-end pr-2 gap-2">
                <span className="text-[#666666]" style={{ fontWeight: "bold" }}>
                  Total a pagar:{" "}
                </span>
              </div>

              <div className="flex flex-col justify-center items-center pr-2 gap-2">
                <span className="text-[#666666]" style={{ fontWeight: "bold" }}>
                  {productsToShow
                    ? loadingQuote
                      ? "Calculando..."
                      : hasValidQuote
                        ? formatCurrency(totalConEnvio)
                        : "—"
                    : null}
                </span>
              </div>
            </div>

            {productsToShow &&
              productsToShow?.length > 0 && ( //Antes dataCart
                <div
                  className={`w-full flex justify-end items-center gap-5 mt-4 ${style.rowButtonsActions}`}
                >
                  <FormControlLabel
                    disabled={loadingCreateOrder}
                    control={<Checkbox checked={selectedFactura} />}
                    label="Generar Factura"
                    onChange={handleSelectedFactura}
                  />

                  <button
                    disabled={loadingCreateOrder}
                    onClick={() => onRouterLink("/forma-de-pago")}
                    className="border py-2 px-5 text-black rounded"
                  >
                    Atrás
                  </button>
                  <button
                    disabled={loadingCreateOrder || !canConfirmPayment}
                    className="bg-[#B92B3D] py-2 px-5 text-white rounded disabled:opacity-60"
                    onClick={() => {
                      if (!hasToken) {
                        setDataModal({
                          isOpen: true,
                          message:
                            "Tu sesión expiró, debes iniciar sesión nuevamente.",
                          title: "Sesión expirada",

                          onClose: () => {
                            setDataModal((prev) => ({
                              ...prev,
                              isOpen: false,
                            }));
                          },

                          onConfirm: async () => {
                            setDataModal((prev) => ({
                              ...prev,
                              isOpen: false,
                            }));
                          },

                          type: "info",
                        });
                      } else {
                        handleCreateOrder();
                      }
                    }}
                  >
                    {loadingCreateOrder ? (
                      <MdAutorenew size={20} className="m-auto the-spinner" />
                    ) : (
                      <>Confirmar compra</>
                    )}
                  </button>
                </div>
              )}
          </div>
        </>
      ) : (
        <Alert severity="info">Sin contenido disponible</Alert>
      )}
    </section>
  );
};

export default Resumen;
