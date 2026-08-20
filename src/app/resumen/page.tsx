"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MdAutorenew } from "react-icons/md";

import Table from "../components/table/Table";

import TimelineComponent from "../components/timeline/TimelineComponent";

import { useTheContext } from "../services/globalContext";

import useService from "../services/useService";

import useResumen from "./useResumen";

import { Alert, Checkbox, FormControlLabel } from "@mui/material";
import EmptyState from "../components/emptyState/EmptyState";

import { CheckoutStep } from "../components/timeline/checkoutSteps";

import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import DeliveryReconfigAlert from "../components/checkout/DeliveryReconfigAlert";
import CheckoutAvailabilityAlert from "../components/checkout/CheckoutAvailabilityAlert";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import useCheckoutAvailability from "../hooks/useCheckoutAvailability";
import { useStickyCheckoutActions } from "../hooks/useStickyCheckoutActions";
import { resolveTechSmartGabineteShippingNotice } from "../utils/techsmartGabineteShipping";
import { openDeliveryReconfigModal } from "../utils/deliveryReconfigModal";

import style from "./resumen.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import ResumenProductCards from "./ResumenProductCards";
import PhoneNumberForm from "../components/googlePhonePrompt/PhoneNumberForm";
import {
  clearPendingPhonePrompt,
  openPhonePromptModal,
} from "../utils/phonePromptModal";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import CheckoutFlowSkeleton from "../components/skeleton/CheckoutFlowSkeleton";
import CheckoutSummarySkeleton from "../components/skeleton/CheckoutSummarySkeleton";
import ClientPortal from "../components/UI/ClientPortal/ClientPortal";

const Resumen = () => {
  useCheckoutGuard(CheckoutStep.RESUMEN);

  const { hasToken, setDataModal, dataCart, buyNowProduct } = useTheContext();

  const { onRouterLink, formatCurrency, productsToShow, requestGet } = useService();
  const {
    needsWarning,
    goToDeliveryOptions,
    warningMessage,
    unconfiguredKeys,
    invalidShippingKeys,
  } = useDeliveryReconfiguration();
  const { canPay } = useCheckoutAvailability();
  const { bottomSentinelRef, stickyActionsClassName } =
    useStickyCheckoutActions();
  const [validatingPhone, setValidatingPhone] = useState(false);
  const validatingPhoneRef = useRef(false);

  useEffect(() => {
    return () => {
      clearPendingPhonePrompt();
    };
  }, []);

  const {

    rows,

    columns,

    loadingCreateOrder,

    totalPagar,

    selectedFactura,

    summary,

    summaryError,

    fetchSummary,

    costoTotalEnvio,

    costoEnvio,

    costoSeguro,

    isMobileCheckout,

    handleCreateOrder,

    handleChangeSucursal,

    handleRemoveProduct,

    handleSelectedFactura,

    loadingSummary,

    changingSucursal,

    loadingRemoveProduct,

    removingProductKey,

  } = useResumen();

  useBeforeUnloadGuard(
    loadingCreateOrder ||
      validatingPhone ||
      changingSucursal ||
      loadingRemoveProduct,
  );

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

  const requirePhoneAndCreateOrder = async () => {
    if (
      validatingPhoneRef.current ||
      validatingPhone ||
      loadingCreateOrder ||
      changingSucursal
    )
      return;
    validatingPhoneRef.current = true;
    setValidatingPhone(true);

    try {
      const response = await requestGet("/user/getPhone", false);
      const hasPhone = Boolean(response?.data?.data?.hasPhone);

      // Obligatorio si aún no hay teléfono en users.phone.
      if (hasPhone) {
        await handleCreateOrder();
        return;
      }

      const closePhoneModal = () => {
        setDataModal((previous) => ({
          ...previous,
          isOpen: false,
          preventClose: false,
        }));
      };

      openPhonePromptModal({
        setDataModal,
        mode: "required",
        modal: {
          type: "warning",
          title: "WhatsApp requerido",
            message: (
              <div
                className="flex flex-col flex-1 min-h-0 w-full"
                data-cy="checkout-required-phone-modal"
              >
                <PhoneNumberForm
                initialHasPhone={false}
                initialPhoneMasked={null}
                autoFocus
                required
                showSuccessMessage={false}
                onSaved={async () => {
                  closePhoneModal();
                  await handleCreateOrder();
                }}
              />
            </div>
          ),
          showActions: false,
          compact: true,
          preventClose: true,
          onClose: () => {},
          onConfirm: async () => {},
        },
      });
    } catch (error: any) {
      // No pisar un modal ya abierto; si hay idle, mostrar el error.
      openPhonePromptModal({
        setDataModal,
        mode: "reminder",
        modal: {
          type: "error",
          title: "No se pudo validar el WhatsApp",
          message:
            error?.response?.data?.message ||
            "Intenta nuevamente antes de confirmar tu compra.",
          preventClose: false,
          showActions: true,
          onClose: () =>
            setDataModal((previous) => ({ ...previous, isOpen: false })),
          onConfirm: () =>
            setDataModal((previous) => ({ ...previous, isOpen: false })),
        },
      });
    } finally {
      validatingPhoneRef.current = false;
      setValidatingPhone(false);
    }
  };

  return (

    <section>
      {changingSucursal ? (
        <ClientPortal>
          <div
            className={style.sucursalOverlay}
            role="status"
            aria-live="assertive"
            aria-busy="true"
          >
            <div className={style.sucursalOverlayCard}>
              <MdAutorenew size={42} className="the-spinner" aria-hidden />
              <p className={style.sucursalOverlayTitle}>Cambiando sucursal…</p>
              <p className={style.sucursalOverlayHint}>
                Espera un momento. No cierres ni recargues la página.
              </p>
            </div>
          </div>
        </ClientPortal>
      ) : null}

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

              {isMobileCheckout ? (
                <ResumenProductCards
                  rows={rows}
                  productsToShow={productsToShow}
                  formatCurrency={formatCurrency}
                  changingSucursal={changingSucursal}
                  loadingRemoveProduct={loadingRemoveProduct}
                  removingProductKey={removingProductKey}
                  onChangeSucursal={handleChangeSucursal}
                  onRemoveProduct={handleRemoveProduct}
                />
              ) : (
                <Table rowsDataGrid={rows} columnsDataGrid={columns} />
              )}

            </div>

            {techSmartGabineteNotice && (
              <Alert severity="info" className="mx-4 my-3">
                <strong>Importante — Envío de gabinetes:</strong> entre los
                productos de tu pedido hay{" "}
                <strong>{techSmartGabineteNotice.gabineteCount}</strong> gabinete
                {techSmartGabineteNotice.gabineteCount === 1 ? "" : "s"}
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

            {loadingSummary && !summary ? (
              <CheckoutSummarySkeleton />
            ) : summaryError ? (
              <div
                className="w-full mt-4 flex flex-col gap-3 px-1"
                data-cy="checkout-summary-error"
              >
                <Alert severity="error">{summaryError}</Alert>
                <button
                  type="button"
                  className="self-start border border-[#B92B3D] text-[#B92B3D] px-4 py-2 rounded hover:bg-[#fff5f6]"
                  data-cy="checkout-summary-retry"
                  onClick={() => void fetchSummary(productsToShow)}
                >
                  Reintentar
                </button>
              </div>
            ) : !summary ? (
              <CheckoutSummarySkeleton />
            ) : (
              <>
            <div className="w-full mt-4 flex flex-col gap-3 sm:gap-2">
              {Number(costoEnvio) > 0 && (
                <div className="flex justify-between sm:grid sm:grid-cols-[4fr_1fr] items-center">
                  <span className="text-[#808080] text-sm font-semibold sm:font-normal sm:text-right pr-2">
                    Costo de envío:
                  </span>
                  <span className="text-[#808080] text-sm sm:text-center pl-2 sm:pl-0 sm:border-l-0 border-l-2 border-[#bb3d4b]">
                    {productsToShow ? formatCurrency(Number(costoEnvio)) : null}
                  </span>
                </div>
              )}
              {Number(costoSeguro) > 0 && (
                <div className="flex justify-between sm:grid sm:grid-cols-[4fr_1fr] items-center">
                  <span className="text-[#808080] text-sm font-semibold sm:font-normal sm:text-right pr-2">
                    Costo del seguro de envío:
                  </span>
                  <span className="text-[#808080] text-sm sm:text-center pl-2 sm:pl-0 sm:border-l-0 border-l-2 border-[#bb3d4b]">
                    {productsToShow ? formatCurrency(Number(costoSeguro)) : null}
                  </span>
                </div>
              )}
              <div className="flex justify-between sm:grid sm:grid-cols-[4fr_1fr] items-center">
                <span className="text-[#808080] text-sm font-semibold sm:font-normal sm:text-right pr-2">
                  Tipo de pago:
                </span>
                <span className="text-[#808080] text-sm font-medium sm:text-center pl-2 sm:pl-0 sm:border-l-0 border-l-2 border-[#bb3d4b]">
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

            <div className="w-full flex justify-between sm:grid sm:grid-cols-[4fr_1fr] items-center">
              <span className="text-[#666666] font-bold text-lg sm:text-right pr-2">
                Total a pagar:{" "}
              </span>
              <span className="text-[#bb3d4b] font-bold text-xl sm:text-center pl-2 sm:pl-0 sm:border-l-0 border-l-2 border-[#bb3d4b]">
                {productsToShow
                  ? formatCurrency(
                      Number(summary?.total) ||
                        totalPagar + costoTotalEnvio,
                    )
                  : null}
              </span>
            </div>
              </>
            )}



            {productsToShow && productsToShow?.length > 0 && (

              <>
              <div

                className={`w-full flex justify-end items-center gap-5 ${style.rowButtonsActions} ${stickyActionsClassName} ${
                  loadingCreateOrder || changingSucursal
                    ? "pointer-events-none opacity-70"
                    : ""
                }`}

              >

                <FormControlLabel

                  disabled={loadingCreateOrder || changingSucursal}

                  control={
                    <Checkbox
                      checked={selectedFactura}
                      disabled={loadingCreateOrder || changingSucursal}
                      data-cy="checkout-invoice-checkbox"
                    />
                  }

                  label="Generar Factura"

                  onChange={handleSelectedFactura}

                />



                <button
                  type="button"
                  disabled={loadingCreateOrder || changingSucursal}
                  onClick={() => {
                    if (loadingCreateOrder || changingSucursal) return;
                    onRouterLink("/forma-de-pago");
                  }}
                  className="border-2 border-[#B92B3D] bg-white text-[#B92B3D] font-semibold py-2 px-5 rounded hover:bg-[#fff5f6] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  data-cy="checkout-back"
                >

                  Atrás

                </button>

                <button
                  type="button"
                  disabled={
                    loadingCreateOrder ||
                    validatingPhone ||
                    changingSucursal ||
                    loadingSummary ||
                    Boolean(summaryError) ||
                    !summary ||
                    !canPay
                  }
                  className="bg-[#B92B3D] py-2 px-5 text-white rounded disabled:cursor-not-allowed min-w-[160px] disabled:opacity-50"
                  data-cy="checkout-confirm-purchase"
                  onClick={() => {
                    if (
                      loadingCreateOrder ||
                      changingSucursal ||
                      loadingSummary ||
                      summaryError ||
                      !summary ||
                      !canPay
                    )
                      return;

                    if (needsWarning) {
                      openDeliveryReconfigModal({
                        setDataModal,
                        message: warningMessage,
                        pendingGroupKeys: [
                          ...unconfiguredKeys,
                          ...invalidShippingKeys,
                        ],
                        onGoToDeliveryOptions: goToDeliveryOptions,
                      });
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

                      void requirePhoneAndCreateOrder();

                    }

                  }}

                >

                  {loadingCreateOrder || validatingPhone ? (
                    <span className="flex items-center justify-center gap-2">
                      <MdAutorenew size={20} className="the-spinner" />
                      {validatingPhone ? "Validando..." : "Redirigiendo..."}
                    </span>
                  ) : (
                    <>Confirmar compra</>
                  )}

                </button>

              </div>
              <div
                ref={bottomSentinelRef}
                style={{ height: "1px", width: "100%" }}
              />
              </>

            )}

          </div>

        </>

      ) : dataCart?.length || buyNowProduct ? (
        <CheckoutFlowSkeleton activeStep={3} />
      ) : (
        <EmptyState
          title="Sin contenido disponible"
          description="Agrega productos al carrito para continuar con tu compra."
          icon="orders"
        />
      )}

    </section>

  );

};



export default Resumen;

