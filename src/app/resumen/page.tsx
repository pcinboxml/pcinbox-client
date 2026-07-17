"use client";

import { useMemo } from "react";
import { MdAutorenew } from "react-icons/md";

import Table from "../components/table/Table";

import TimelineComponent from "../components/timeline/TimelineComponent";

import { useTheContext } from "../services/globalContext";

import useService from "../services/useService";

import useResumen from "./useResumen";

import { Alert, Checkbox, FormControlLabel } from "@mui/material";

import { CheckoutStep } from "../components/timeline/checkoutSteps";

import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import DeliveryReconfigAlert from "../components/checkout/DeliveryReconfigAlert";
import CheckoutAvailabilityAlert from "../components/checkout/CheckoutAvailabilityAlert";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import useCheckoutAvailability from "../hooks/useCheckoutAvailability";
import { resolveTechSmartGabineteShippingNotice } from "../utils/techsmartGabineteShipping";

import style from "./resumen.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";



const Resumen = () => {

  useCheckoutGuard(CheckoutStep.RESUMEN);



  const { hasToken, setDataModal } = useTheContext();

  const { onRouterLink, formatCurrency, productsToShow } = useService();
  const { needsWarning, goToDeliveryOptions } = useDeliveryReconfiguration();
  const { canPay } = useCheckoutAvailability();

  const {

    rows,

    columns,

    loadingCreateOrder,

    totalPagar,

    selectedFactura,

    summary,

    costoTotalEnvio,

    costoEnvio,

    costoSeguro,

    handleCreateOrder,

    handleSelectedFactura,

  } = useResumen();

  const techSmartGabineteNotice = useMemo(
    () =>
      productsToShow?.length
        ? resolveTechSmartGabineteShippingNotice(
            productsToShow,
            summary?.dataPurchase,
          )
        : null,
    [productsToShow, summary?.dataPurchase],
  );

  return (

    <section>

      {productsToShow && productsToShow.length > 0 ? (

        <>

          <TimelineComponent activeStep={3} />

          <DeliveryReconfigAlert />
          <CheckoutAvailabilityAlert />

          <div className="container-tabla  w-[90%] mx-auto my-3">

            <div

              className="header-container-tabla w-[100%] p-2 bg-[#666666] flex items-center"

              style={{

                borderTopLeftRadius: "10px",

                borderTopRightRadius: "10px",

              }}

            >

              <ImgWithFallback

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

            {techSmartGabineteNotice && (
              <Alert severity="info" className="mx-4 my-3">
                <strong>Importante — gabinetes TechSmart:</strong> entre los
                productos de tu pedido hay{" "}
                <strong>{techSmartGabineteNotice.gabineteCount}</strong> gabinete
                {techSmartGabineteNotice.gabineteCount === 1 ? "" : "s"} de
                TechSmart
                {techSmartGabineteNotice.usesCarrierShipping ? (
                  <>
                    {" "}
                    con envío por paquetería. Se cobra un{" "}
                    <strong>envío por cada gabinete</strong>
                    {Number(costoSeguro) > 0 ? (
                      <>
                        {" "}
                        y el <strong>seguro de envío</strong> también se calculó{" "}
                        <strong>por separado para cada gabinete</strong>
                      </>
                    ) : (
                      <>
                        ; si contratas <strong>seguro de envío</strong>, también
                        se calcula{" "}
                        <strong>por separado para cada gabinete</strong>
                      </>
                    )}
                    . El resto de productos del mismo grupo comparten un solo
                    envío
                    {Number(costoSeguro) > 0 ? " y un solo seguro" : ""}.
                  </>
                ) : (
                  <>
                    . Si eliges <strong>Paquete Express</strong> o{" "}
                    <strong>Estafeta</strong>, se cobra un{" "}
                    <strong>envío por cada gabinete</strong> y el seguro de
                    envío, si lo contratas, también se calcula por separado para
                    cada gabinete; el resto de productos del grupo comparten un
                    solo envío y un solo seguro.
                  </>
                )}
              </Alert>
            )}

            <div className="w-full mt-4 flex flex-col sm:grid sm:grid-cols-[4fr_1fr] gap-2 sm:gap-0">
              <div className="flex flex-col justify-center items-start sm:items-end pr-2 gap-2">
                {Number(costoEnvio) > 0 && (
                  <span className="text-[#808080] text-sm font-semibold sm:font-normal">
                    Costo de envío:
                  </span>
                )}
                {Number(costoSeguro) > 0 && (
                  <span className="text-[#808080] text-sm font-semibold sm:font-normal">
                    Costo del seguro de envío:
                  </span>
                )}
                <span className="text-[#808080] text-sm font-semibold sm:font-normal">Tipo de pago:</span>
              </div>
              <div className="flex flex-col justify-end items-start sm:items-center gap-2 pl-2 sm:pl-0 border-l-2 sm:border-l-0 border-[#bb3d4b]">
                {Number(costoEnvio) > 0 && (
                  <span className="text-[#808080] text-sm">
                    {productsToShow ? formatCurrency(Number(costoEnvio)) : null}
                  </span>
                )}
                {Number(costoSeguro) > 0 && (
                  <span className="text-[#808080] text-sm">
                    {productsToShow ? formatCurrency(Number(costoSeguro)) : null}
                  </span>
                )}
                <span className="text-[#808080] text-sm font-medium">
                  {summary?.paymentMethod?.name == "tarjeta_debito_credito"
                    ? "Tarjeta Crédito/Débito"
                    : summary?.paymentMethod?.name == "transferencia"
                      ? "Transferencia"
                      : summary?.paymentMethod?.name == "efectivo_al_recoger"
                        ? "Efectivo en sucursal"
                        : summary?.paymentMethod?.name == "tarjeta_al_recoger"
                          ? "Tarjeta Crédito/Débito en sucursal"
                          : summary?.paymentMethod?.name == "efectivo"
                            ? "Efectivo (OXXO)"
                            : summary?.paymentMethod?.name == "mercadopago"
                              ? "Mercado Pago"
                              : summary?.paymentMethod?.name == "openpay"
                                ? "OpenPay"
                                : summary?.paymentMethod?.name ?? "—"}
                </span>
              </div>
            </div>

            <hr className="my-4" />

            <div className="w-full flex flex-col sm:grid sm:grid-cols-[4fr_1fr] gap-2 sm:gap-0">
              <div className="flex flex-col justify-center items-start sm:items-end pr-2 gap-2">
                <span className="text-[#666666] font-bold text-lg">
                  Total a pagar:{" "}
                </span>
              </div>
              <div className="flex flex-col justify-center items-start sm:items-center pr-2 gap-2 pl-2 sm:pl-0 border-l-2 sm:border-l-0 border-[#bb3d4b]">
                <span className="text-[#bb3d4b] font-bold text-xl">
                  {productsToShow
                    ? formatCurrency(
                        Number(summary?.total) ||
                          totalPagar + costoTotalEnvio,
                      )
                    : null}
                </span>
              </div>
            </div>



            {productsToShow && productsToShow?.length > 0 && (

              <div

                className={`w-full flex justify-end items-center gap-5 mt-4 ${style.rowButtonsActions} ${
                  loadingCreateOrder ? "pointer-events-none opacity-70" : ""
                }`}

              >

                <FormControlLabel

                  disabled={loadingCreateOrder}

                  control={
                    <Checkbox
                      checked={selectedFactura}
                      disabled={loadingCreateOrder}
                      data-cy="checkout-invoice-checkbox"
                    />
                  }

                  label="Generar Factura"

                  onChange={handleSelectedFactura}

                />



                <button
                  type="button"
                  disabled={loadingCreateOrder}
                  onClick={() => {
                    if (loadingCreateOrder) return;
                    onRouterLink("/forma-de-pago");
                  }}
                  className="border py-2 px-5 text-black rounded disabled:cursor-not-allowed"
                  data-cy="checkout-back"
                >

                  Atrás

                </button>

                <button
                  type="button"
                  disabled={loadingCreateOrder || !canPay}
                  className="bg-[#B92B3D] py-2 px-5 text-white rounded disabled:cursor-not-allowed min-w-[160px] disabled:opacity-50"
                  data-cy="checkout-confirm-purchase"
                  onClick={() => {
                    if (loadingCreateOrder || !canPay) return;

                    if (needsWarning) {
                      goToDeliveryOptions();
                      return;
                    }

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

                      void handleCreateOrder();

                    }

                  }}

                >

                  {loadingCreateOrder ? (
                    <span className="flex items-center justify-center gap-2">
                      <MdAutorenew size={20} className="the-spinner" />
                      Redirigiendo...
                    </span>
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

