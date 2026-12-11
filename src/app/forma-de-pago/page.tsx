"use client";

import TimelineComponent from "../components/timeline/TimelineComponent";
import useFormaDePago from "./useFormaDePago";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import { setCheckoutStep } from "../utils/checkoutStorage";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { useEffect, useRef, useState } from "react";
import useStorage from "../services/useStorage";
import EmptyState from "../components/emptyState/EmptyState";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import DeliveryReconfigAlert from "../components/checkout/DeliveryReconfigAlert";
import CheckoutAvailabilityAlert from "../components/checkout/CheckoutAvailabilityAlert";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import useCheckoutAvailability from "../hooks/useCheckoutAvailability";
import { blockCheckoutIfUnavailable } from "../utils/checkoutAvailability.utils";
import { openDeliveryReconfigModal } from "../utils/deliveryReconfigModal";
import style from "./forma-de-pago.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import CheckoutFlowSkeleton from "../components/skeleton/CheckoutFlowSkeleton";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import { usePrefetchRoute } from "../hooks/usePrefetchRoute";
import useCheckoutContentReady from "../hooks/useCheckoutContentReady";
import { openSessionExpiredModal } from "../utils/sessionExpiredModal";
import { openActionErrorModal } from "../utils/actionErrorModal";
import { getAuthUserId } from "../utils/authStorage";

const FormaDePago = () => {
  useCheckoutGuard(CheckoutStep.FORMA_DE_PAGO);

  const {
    optionsPago,
    idMethodPay,
    handleSelectOptionPay,
    handleSelectOptionPayById,
    getValuesStorage2,
  } = useFormaDePago();

  const {
    selectedCard,
    dataCart,
    setDataModal,
    dataCard,
    buyNowProduct,
    hasToken,
  } = useTheContext();
  const checkoutContentReady = useCheckoutContentReady();
  const { onRouterLink, productsToShow, startRouteLoader, cancelRouteLoader } = useService();
  const { checkoutMode } = useStorage();
  const { saveDraft, savingDraft } = useCheckoutDraft();
  const continuingRef = useRef(false);
  const [continuing, setContinuing] = useState(false);

  usePrefetchRoute("/resumen");
  useBeforeUnloadGuard(continuing || savingDraft);
  const {
    needsWarning,
    goToDeliveryOptions,
    warningMessage,
    unconfiguredKeys,
    invalidShippingKeys,
  } = useDeliveryReconfiguration();
  const { canPay } = useCheckoutAvailability();

  // const { requestPostPagos } = usePasarelaDePagos();

  // const productsToShow =
  //   checkoutMode === "buy_now" && buyNowProduct != null
  //     ? [buyNowProduct]
  //     : dataCart;

  const {
    progressPay,
    handleWriteStorageProgressPay,
  } = useStorage();

  useEffect(() => {
    getValuesStorage2();
  }, []);

  return (
    <section>
      {productsToShow && productsToShow?.length > 0 ? ( //Antes dataCart
        <>
          <TimelineComponent activeStep={2} />
          <DeliveryReconfigAlert />
          <CheckoutAvailabilityAlert />
          <div className="container-tabla  w-[90%] mx-auto mt-2">
            <div
              className="header-container-tabla w-[100%] p-2 bg-[#666666]"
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
            </div>

            <div
              className={`flex flex-col lg:grid ${
                idMethodPay == 1 || idMethodPay == 2
                  ? "lg:grid-cols-[2fr_1fr]"
                  : "lg:grid-cols-[1fr]"
              }`}
            >
              <div className="flex items-center flex-col p-3">
                <div>
                  <h5
                    style={{
                      fontWeight: "bold",
                      fontSize: "17px",
                      color: "var(--app-text-muted)",
                    }}
                    className="text-center"
                  >
                    ¿Cómo deseas pagar tus productos?
                  </h5>
                </div>

                <div className={style.paymentBlock}>
                <div className="border border-[var(--app-border)] dark:border-zinc-700 dark:bg-zinc-900 rounded w-full">
                  {optionsPago &&
                    optionsPago
                      .filter((f) => {
                        if (progressPay?.optionSend?.name != "sucursal") {
                          return (
                            f.value != "efectivo_al_recoger" &&
                            f.value != "tarjeta_al_recoger"
                          );
                        }
                        return true;
                      })
                      .filter((pago) => {
                        return pago.id;
                        // if (totalPrice >= 10000) {
                        //   return pago.id == 1 || pago.id == 7 || pago.id == 6;
                        // } else {
                        //   return pago.id == 1 || pago.id == 5 || pago.id == 7;
                        // }
                      })
                      .map((pag_, index) => {
                        return (
                          <div
                            className="flex items-center relative py-2 px-3"
                            style={{ borderBottom: "1px solid var(--app-border)" }}
                            key={index}
                            onClick={() => handleSelectOptionPayById(pag_.id)}
                          >
                            <input
                              type="radio"
                              value={pag_.id}
                              name="pago"
                              id={pag_.value}
                              className={style.paymentMethodRadio}
                              data-cy={`payment-method-${pag_.value}`}
                              checked={idMethodPay == pag_.id}
                              onChange={handleSelectOptionPay}
                              onClick={(e) => e.stopPropagation()}
                            />

                            <label
                              className={`form-check-label ${style.labelPago}`}
                              htmlFor={pag_.value}
                            >
                              <div className="w-full flex items-center">
                                {pag_.icon}
                                <span
                                  className="text-[#666666] dark:text-zinc-300 mx-2"
                                  style={{ fontWeight: "100" }}
                                >
                                  {pag_.label}
                                </span>
                              </div>
                            </label>
                          </div>
                        );
                      })}
                </div>

              {/* {idMethodPay != 0 && (
                <div style={{ marginTop: "10px" }}>
                  {idMethodPay == 1 ? (
                    <>
                      {dataCard && dataCard.length > 0 ? (
                        <>
                          <h5
                            style={{
                              fontWeight: "bold",
                              fontSize: "17px",
                              color: "var(--app-text-muted)",
                            }}
                          >
                            Selecciona el metodo de pago
                          </h5>
                          <div
                            className="h-[auto] max-h-[250px] border border-[var(--app-border)] dark:border-zinc-700 dark:bg-zinc-900/60 py-2 px-3 rounded"
                            style={{
                              overflowY: "auto",
                              overflowX: "hidden",
                            }}
                          >
                            <ListCardsSave dataCard={dataCard} />
                          </div>
                          <div className="flex justify-start gap-2 mb-5">
                            <button
                              onClick={handleRegisterCard}
                              className="cursor-pointer border rounded px-3 py-2 my-2 flex justify-center items-center gap-2 bg-[var(--app-brand)] text-[var(--app-brand-ink)] font-bold"
                            >
                              <MdAdd /> Agregar tarjeta
                            </button>

                            {selectedCard == "" ||
                            selectedCard == null ||
                            !selectedCard ? null : (
                              <button
                                onClick={handleRemoveCard}
                                className="cursor-pointer text-white border rounded px-3 py-2 my-2 flex justify-center items-center gap-2 bg-[#52525b] dark:bg-zinc-700 font-bold"
                              >
                                <MdDelete /> Eliminar tarjeta
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <button
                          onClick={handleRegisterCard}
                          className="cursor-pointer border rounded px-3 py-2 my-2 flex justify-center items-center gap-2 bg-[var(--app-brand)] text-[var(--app-brand-ink)] font-bold"
                        >
                          <MdAdd /> Agregar tarjeta
                        </button>
                      )}
                    </>
                  ) : null}

                  {/* <div className="mt-3">
                    <h5
                      style={{
                        fontWeight: "bold",
                        fontSize: "17px",
                        color: "var(--app-text-muted)",
                      }}
                    >
                      {idMethodPay == 1
                        ? "Registro de tarjeta"
                        : idMethodPay == 2
                        ? "Transferencia bancaria"
                        : ""}
                    </h5>
                  </div> 
                   {idMethodPay == 1 ? (
                    <StripeProviderClient>
                      <CardForm
                        userId={Number(getAuthUserId() || 0)}
                      />
                    </StripeProviderClient>
                  ) : null} 
                </div>
              )} */}
            {productsToShow && (
              <div className="flex w-full flex-col gap-3 lg:flex-row lg:justify-end">
                <button
                  onClick={() => onRouterLink("/opciones-entrega")}
                  className="box-border w-full lg:w-auto lg:min-w-[9.5rem] rounded border-2 border-[var(--checkout-brand)] bg-white py-2 px-5 text-center font-semibold text-[var(--checkout-brand)] transition-colors hover:bg-[#fff5f6] dark:bg-zinc-900 dark:hover:bg-[var(--app-brand)]/15"
                  data-cy="checkout-back"
                >
                  Atrás
                </button>
                <button
                  className="box-border w-full lg:w-auto lg:min-w-[9.5rem] rounded bg-[var(--app-brand)] py-2 px-5 text-center text-[var(--app-brand-ink)] disabled:cursor-not-allowed disabled:opacity-50"
                  data-cy="checkout-payment-continue"
                  disabled={!canPay || continuing || savingDraft}
                  aria-busy={continuing || savingDraft}
                  onClick={async () => {
                    if (continuingRef.current || continuing || savingDraft) return;
                    if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
                      return;
                    }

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
                      openSessionExpiredModal(setDataModal);
                      return;
                    }
                    if (!idMethodPay) {
                      setDataModal({
                        isOpen: true,
                        message: "Elige un metodo de pago",
                        title: "Error",
                        type: "error",
                        onClose: () => {
                          setDataModal((prev) => ({
                            ...prev,
                            isOpen: false,
                          }));
                        },
                        onConfirm: () => {
                          setDataModal((prev) => ({
                            ...prev,
                            isOpen: false,
                          }));
                        },
                      });
                      return;
                    }
                    if (
                      idMethodPay == 1 &&
                      (dataCard.length == 0 ||
                        selectedCard == "" ||
                        selectedCard == null ||
                        !selectedCard)
                    ) {
                      setDataModal({
                        isOpen: true,
                        message: "Selecciona el metodo de pago",
                        title: "Error",
                        type: "error",
                        onClose: () => {
                          setDataModal((prev) => ({
                            ...prev,
                            isOpen: false,
                          }));
                        },
                        onConfirm: () => {
                          setDataModal((prev) => ({
                            ...prev,
                            isOpen: false,
                          }));
                        },
                      });
                      return;
                    }

                    const paymentName =
                      idMethodPay == 1
                        ? "tarjeta_debito_credito"
                        : idMethodPay == 2
                          ? "transferencia"
                          : idMethodPay == 3
                            ? "efectivo_al_recoger"
                            : idMethodPay == 4
                              ? "tarjeta_al_recoger"
                              : idMethodPay == 6
                                ? "mercadopago"
                                : idMethodPay == 5
                                  ? "efectivo"
                                  : idMethodPay == 7
                                    ? "openpay"
                                    : "";

                    continuingRef.current = true;
                    setContinuing(true);
                    startRouteLoader();
                    try {
                      handleWriteStorageProgressPay({
                        methodPay: {
                          name: idMethodPay.toString(),
                          typeMethod: paymentName,
                          idCard: selectedCard,
                        },
                      });

                      await saveDraft({
                        checkoutMode: checkoutMode as "cart" | "buy_now",
                        checkoutStep: CheckoutStep.RESUMEN,
                        buyNow:
                          checkoutMode === "buy_now" && buyNowProduct
                            ? {
                                idProduct: buyNowProduct.idProduct,
                                quantity: Number(buyNowProduct.quantity),
                                storeId: buyNowProduct.storeId ?? null,
                              }
                            : null,
                        paymentMethod: {
                          id: idMethodPay,
                          name: paymentName,
                          typeMethod: paymentName,
                          idCard: selectedCard,
                        },
                      });

                      setCheckoutStep(CheckoutStep.RESUMEN);

                      onRouterLink("/resumen");
                    } catch {
                      continuingRef.current = false;
                      setContinuing(false);
                      cancelRouteLoader();
                      openActionErrorModal(setDataModal, {
                        title: "No se pudo continuar",
                        message:
                          "No pudimos guardar tu método de pago. Revisa tu conexión e intenta de nuevo.",
                      });
                    }
                  }}
                >
                  <LoadingButtonContent loading={continuing || savingDraft}>
                    Continuar
                  </LoadingButtonContent>
                </button>
              </div>
            )}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : !checkoutContentReady || dataCart?.length || buyNowProduct ? (
        <CheckoutFlowSkeleton activeStep={2} />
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

export default FormaDePago;
