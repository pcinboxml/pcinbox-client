"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { MdAutorenew } from "react-icons/md";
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
import { openDeliveryReconfigModal } from "../utils/deliveryReconfigModal";
import style from "./resumen.module.css";
import ResumenProductCards from "./ResumenProductCards";
import ResumenShippingAddresses from "./ResumenShippingAddresses";
import ResumenPaymentMethod from "./ResumenPaymentMethod";
import { collectResumenDeliveryEntries } from "./resumenAddress.utils";
import { retainDeliveryRecordsForProducts } from "../utils/checkoutValidation";
import PhoneNumberForm from "../components/googlePhonePrompt/PhoneNumberForm";
import {
  clearPendingPhonePrompt,
  openPhonePromptModal,
} from "../utils/phonePromptModal";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import CheckoutFlowSkeleton from "../components/skeleton/CheckoutFlowSkeleton";
import CheckoutSummarySkeleton from "../components/skeleton/CheckoutSummarySkeleton";
import ClientPortal from "../components/UI/ClientPortal/ClientPortal";
import useCheckoutContentReady from "../hooks/useCheckoutContentReady";
import { AddressI } from "../interfaces/address/address.interface";

const PAYMENT_TERMS_PLACEHOLDER = (
  <>
    <p>
      Los precios mostrados incluyen IVA. Al confirmar la orden aceptas los
      términos de compra de PCinBOX vigentes al momento del pago.
    </p>
    <p>
      El tiempo de procesamiento y entrega puede variar según la bodega y el
      método de envío seleccionado. Los productos sujetos a disponibilidad de
      inventario al momento de confirmar.
    </p>
    
  </>
);

const Resumen = () => {
  useCheckoutGuard(CheckoutStep.RESUMEN);

  const {
    hasToken,
    setDataModal,
    dataCart,
    buyNowProduct,
    dataUserAddress,
    setDataUserAddress,
  } = useTheContext();
  const checkoutContentReady = useCheckoutContentReady();

  const { onRouterLink, formatCurrency, productsToShow, requestGet } =
    useService();
  const {
    needsWarning,
    goToDeliveryOptions,
    warningMessage,
    unconfiguredKeys,
    invalidShippingKeys,
  } = useDeliveryReconfiguration();
  const { canPay } = useCheckoutAvailability();
  const { bottomSentinelRef, stickyActionsClassName, isAtNaturalPosition } =
    useStickyCheckoutActions();
  const [validatingPhone, setValidatingPhone] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsAlert, setShowTermsAlert] = useState(false);
  const [addressesHydrated, setAddressesHydrated] = useState(
    () => (dataUserAddress?.length ?? 0) > 0,
  );
  const validatingPhoneRef = useRef(false);
  const termsSectionRef = useRef<HTMLDivElement | null>(null);
  const actionsBarRef = useRef<HTMLDivElement | null>(null);
  const [actionsBarHeight, setActionsBarHeight] = useState(0);

  useEffect(() => {
    return () => {
      clearPendingPhonePrompt();
    };
  }, []);

  useEffect(() => {
    if (!showTermsAlert) return;
    const isMobile =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches;
    if (!isMobile) return;
    const timer = window.setTimeout(() => {
      termsSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [showTermsAlert]);

  const {
    rows,
    loadingCreateOrder,
    totalPagar,
    selectedFactura,
    summary,
    summaryError,
    fetchSummary,
    costoTotalEnvio,
    costoEnvio,
    costoSeguro,
    handleCreateOrder,
    handleChangeSucursal,
    handleRemoveProduct,
    handleSelectedFactura,
    loadingSummary,
    changingSucursal,
    loadingRemoveProduct,
    removingProductKey,
  } = useResumen();

  useEffect(() => {
    const el = actionsBarRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    // Holgura solo desktop: evita que la barra tape "Total a pagar".
    const DESKTOP_CLEARANCE_PX = 28;
    const syncHeight = () => {
      const h = el.getBoundingClientRect().height;
      if (h <= 0) {
        setActionsBarHeight(0);
        return;
      }
      const isDesktop =
        typeof window !== "undefined" &&
        window.matchMedia("(min-width: 1024px)").matches;
      setActionsBarHeight(isDesktop ? h + DESKTOP_CLEARANCE_PX : h);
    };
    syncHeight();

    const observer = new ResizeObserver(() => syncHeight());
    observer.observe(el);
    window.addEventListener("resize", syncHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, [
    showTermsAlert,
    selectedFactura,
    acceptedTerms,
    isAtNaturalPosition,
    loadingCreateOrder,
    validatingPhone,
  ]);

  useBeforeUnloadGuard(
    loadingCreateOrder ||
      validatingPhone ||
      changingSucursal ||
      loadingRemoveProduct,
  );

  useEffect(() => {
    if (!hasToken) return;
    if (dataUserAddress?.length) {
      setAddressesHydrated(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const resp = await requestGet("/address/hasAddressUser", false);
        // Misma forma que opciones-entrega / perfil: resp.data.data.data
        const list = (resp?.data?.data?.data ??
          resp?.data?.data ??
          []) as AddressI[];
        if (!cancelled && Array.isArray(list)) {
          setDataUserAddress(list);
        }
      } catch {
        /* sin direcciones no bloquea el resumen */
      } finally {
        if (!cancelled) setAddressesHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hasToken, dataUserAddress?.length, requestGet, setDataUserAddress]);

  const deliveryEntries = useMemo(
    () =>
      collectResumenDeliveryEntries({
        dataPurchase: productsToShow?.length
          ? retainDeliveryRecordsForProducts(
              summary?.dataPurchase,
              productsToShow,
            )
          : summary?.dataPurchase,
        deliveryGroups: productsToShow?.length
          ? retainDeliveryRecordsForProducts(
              summary?.draft?.deliveryGroups,
              productsToShow,
            )
          : summary?.draft?.deliveryGroups,
        addresses: dataUserAddress ?? [],
        // Evita "pendiente de confirmar" mientras carga /address.
        waitForAddresses: !addressesHydrated,
      }),
    [
      summary?.dataPurchase,
      summary?.draft?.deliveryGroups,
      productsToShow,
      dataUserAddress,
      addressesHydrated,
    ],
  );

  const homeDeliveryCount = useMemo(
    () => deliveryEntries.filter((e) => e.kind === "home").length,
    [deliveryEntries],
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

  const handleConfirmClick = () => {
    if (
      loadingCreateOrder ||
      changingSucursal ||
      loadingRemoveProduct ||
      loadingSummary ||
      summaryError ||
      !summary ||
      !canPay
    )
      return;

    if (!acceptedTerms) {
      setShowTermsAlert(true);
      return;
    }

    setShowTermsAlert(false);

    if (needsWarning) {
      openDeliveryReconfigModal({
        setDataModal,
        message: warningMessage,
        pendingGroupKeys: [...unconfiguredKeys, ...invalidShippingKeys],
        onGoToDeliveryOptions: goToDeliveryOptions,
      });
      return;
    }

    if (!hasToken) {
      setDataModal({
        isOpen: true,
        message: "Tu sesión expiró, debes iniciar sesión nuevamente.",
        title: "Sesión expirada",
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: async () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        type: "info",
      });
    } else {
      void requirePhoneAndCreateOrder();
    }
  };

  const totalAmount = Number(summary?.total) || totalPagar + costoTotalEnvio;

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
              <p className={style.sucursalOverlayTitle}>Cambiando bodega…</p>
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

          <div className={style.pageShell}>
            <div className={style.layout}>
              <div className={style.mainCol}>
                <section className={style.panel}>
                  <header className={style.panelHeader}>
                    <span className={style.panelHeaderTitle}>
                      {homeDeliveryCount > 0
                        ? "Dirección de envío"
                        : "Entrega"}
                    </span>
                    {deliveryEntries.length > 1 ? (
                      <span className={style.panelHeaderMeta}>
                        {deliveryEntries.length} destinos
                      </span>
                    ) : null}
                  </header>
                  <ResumenShippingAddresses entries={deliveryEntries} />
                </section>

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

                <section className={style.panel}>
                  <header className={style.panelHeader}>
                    <span className={style.panelHeaderTitle}>
                      Condiciones de pago
                    </span>
                  </header>
                  <div className={`${style.panelBody} ${style.paymentTerms}`}>
                    {PAYMENT_TERMS_PLACEHOLDER}
                  </div>
                </section>
              </div>

              <div className={style.sidebarSticky}>
                <aside className={style.sidebar}>
                  <section className={`${style.panel} ${style.summaryPanel}`}>
                  <header className={style.panelHeader}>
                    <span className={style.panelHeaderTitle}>Resumen</span>
                  </header>
                  <div className={style.summaryBody}>
                    {loadingSummary && !summary ? (
                      <CheckoutSummarySkeleton />
                    ) : summaryError ? (
                      <div
                        className="flex flex-col gap-3"
                        data-cy="checkout-summary-error"
                      >
                        <Alert severity="error">{summaryError}</Alert>
                        <button
                          type="button"
                          className="self-start border border-[var(--checkout-brand)] text-[var(--checkout-brand)] px-4 py-2 rounded hover:bg-[#fff5f6] dark:hover:bg-[var(--app-brand)]/15"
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
                        <div className={style.summaryRow}>
                          <span>Total de productos:</span>
                          <strong>
                            {formatCurrency(
                              Number(summary.subtotal) || totalPagar,
                            )}
                          </strong>
                        </div>
                        {Number(costoEnvio) > 0 ? (
                          <div className={style.summaryRow}>
                            <span>Costo de envío:</span>
                            <strong>
                              {formatCurrency(Number(costoEnvio))}
                            </strong>
                          </div>
                        ) : null}
                        {Number(costoSeguro) > 0 ? (
                          <div className={style.summaryRow}>
                            <span>Seguro de envío:</span>
                            <strong>
                              {formatCurrency(Number(costoSeguro))}
                            </strong>
                          </div>
                        ) : null}
                        <div
                          className={`${style.summaryRow} ${style.summaryRowPayment}`}
                        >
                          <span>Tipo de pago:</span>
                          <ResumenPaymentMethod
                            methodName={summary?.paymentMethod?.name}
                          />
                        </div>
                        <div className={style.summaryTotalBlock}>
                          <hr className={style.summaryDivider} />
                          <div className={style.summaryTotal}>
                            <span className={style.summaryTotalLabel}>
                              Total a pagar:
                            </span>
                            <div className={style.summaryTotalValue}>
                              <span className={style.summaryTotalAmount}>
                                {formatCurrency(totalAmount)}
                              </span>
                              <span className={style.summaryIva}>
                                IVA incluido
                              </span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className={style.checkoutActionsWrap}>
                    <div
                      className={style.actionsSpacer}
                      style={
                        actionsBarHeight > 0
                          ? { height: actionsBarHeight }
                          : undefined
                      }
                      aria-hidden
                    />
                    <div
                      ref={actionsBarRef}
                      className={`${style.sidebarActions} ${style.rowButtonsActions} ${stickyActionsClassName} ${
                        !isAtNaturalPosition ? style.sidebarActionsFloating : ""
                      } ${
                        loadingCreateOrder || changingSucursal
                          ? "pointer-events-none opacity-70"
                          : ""
                      }`}
                    >
                      <div className={style.stickyTotal} data-cy="checkout-sticky-total">
                        <span className={style.stickyTotalLabel}>
                          Total a pagar
                          <span className={style.stickyTotalIva}> · IVA incl.</span>
                        </span>
                        <strong className={style.stickyTotalAmount}>
                          {formatCurrency(totalAmount)}
                        </strong>
                      </div>

                      <div className={style.stickyChecks}>
                        <FormControlLabel
                          className={style.checkLabel}
                          disabled={loadingCreateOrder || changingSucursal}
                          control={
                            <Checkbox
                              checked={selectedFactura}
                              disabled={loadingCreateOrder || changingSucursal}
                              data-cy="checkout-invoice-checkbox"
                              size="small"
                              sx={{
                                padding: "3px",
                                color: "var(--app-brand)",
                                "&.Mui-checked": { color: "var(--app-brand)" },
                              }}
                            />
                          }
                          label="Generar Factura"
                          onChange={handleSelectedFactura}
                        />

                        <div
                          ref={termsSectionRef}
                          className={style.termsSection}
                          data-cy="checkout-terms-section"
                        >
                          <FormControlLabel
                            className={style.checkLabel}
                            disabled={loadingCreateOrder || changingSucursal}
                            control={
                              <Checkbox
                                checked={acceptedTerms}
                                disabled={loadingCreateOrder || changingSucursal}
                                onChange={(
                                  _event: ChangeEvent<HTMLInputElement>,
                                  checked: boolean,
                                ) => {
                                  setAcceptedTerms(checked);
                                  if (checked) setShowTermsAlert(false);
                                }}
                                data-cy="checkout-terms-checkbox"
                                size="small"
                                className={
                                  showTermsAlert
                                    ? style.termsCheckboxAlert
                                    : style.termsCheckbox
                                }
                                sx={{
                                  padding: "3px",
                                  color: "var(--app-brand)",
                                  "&.Mui-checked": {
                                    color: "var(--app-brand)",
                                  },
                                }}
                              />
                            }
                            label={
                              <span className={style.termsLabelText}>
                                Acepto términos y condiciones{" "}
                                <a
                                  href="/terminos_y_condiciones"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={style.termsLink}
                                  data-cy="checkout-terms-link"
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  Ver
                                </a>
                              </span>
                            }
                          />

                          {showTermsAlert ? (
                            <Alert
                              severity="warning"
                              variant="filled"
                              className={style.termsAlert}
                              data-cy="checkout-terms-alert"
                              role="alert"
                            >
                              <strong>Atención:</strong> Debes aceptar los
                              términos y condiciones de compra para confirmar tu
                              orden.
                            </Alert>
                          ) : null}
                        </div>
                      </div>

                      <div className={style.actionsButtonsRow}>
                        <button
                          type="button"
                          className={style.confirmBtn}
                          data-cy="checkout-confirm-purchase"
                          disabled={
                            loadingCreateOrder ||
                            validatingPhone ||
                            changingSucursal ||
                            loadingRemoveProduct ||
                            loadingSummary ||
                            Boolean(summaryError) ||
                            !summary ||
                            !canPay
                          }
                          onClick={handleConfirmClick}
                        >
                          {loadingCreateOrder || validatingPhone ? (
                            <span className="flex items-center justify-center gap-2">
                              <MdAutorenew size={18} className="the-spinner" />
                              {validatingPhone ? "Validando..." : "Redirigiendo..."}
                            </span>
                          ) : (
                            "Confirmar orden"
                          )}
                        </button>

                        <button
                          type="button"
                          className={style.backBtn}
                          data-cy="checkout-back"
                          disabled={loadingCreateOrder || changingSucursal}
                          onClick={() => {
                            if (loadingCreateOrder || changingSucursal) return;
                            onRouterLink("/forma-de-pago");
                          }}
                        >
                          Regresar
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    ref={bottomSentinelRef}
                    className={style.stickySentinel}
                    aria-hidden
                  />
                </section>
                </aside>
              </div>
            </div>
          </div>
        </>
      ) : !checkoutContentReady || dataCart?.length || buyNowProduct ? (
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
