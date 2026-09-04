"use client";

import {
  MdAddLocationAlt,
  MdClose,
  MdDirectionsCar,
  MdEmail,
  MdLocationOn,
  MdSchedule,
  MdStore,
} from "react-icons/md";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import TimelineComponent from "../components/timeline/TimelineComponent";
import useService from "../services/useService";
import { useTheContext } from "../services/globalContext";
import { Alert } from "@mui/material";
import EmptyState from "../components/emptyState/EmptyState";
import useOpcionesEntrega from "./useOpcionesEntrega";
import { useEffect, useMemo, useRef, useState } from "react";
import useStorage from "../services/useStorage";
import { CheckCircle } from "lucide-react";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import DeliveryReconfigAlert from "../components/checkout/DeliveryReconfigAlert";
import CheckoutAvailabilityAlert from "../components/checkout/CheckoutAvailabilityAlert";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import useCheckoutAvailability from "../hooks/useCheckoutAvailability";
import { useStickyCheckoutActions } from "../hooks/useStickyCheckoutActions";
import { blockCheckoutIfUnavailable } from "../utils/checkoutAvailability.utils";
import { openSessionExpiredModal } from "../utils/sessionExpiredModal";
import { openActionErrorModal } from "../utils/actionErrorModal";
import { setCheckoutStep } from "../utils/checkoutStorage";
import {
  clearDeliveryReconfigFocusKeys,
  peekDeliveryReconfigFocusKeys,
} from "../utils/deliveryReconfigFocus";
import { isConfiguredShippingMethod } from "../utils/deliveryReconfig.utils";
import {
  endScrollRestoration,
  isScrollRestoring,
  scrollAppToElement,
} from "../utils/scrollUtils";
import {
  supportsCourierShipping,
  supportsPcinboxCustomShipping,
} from "../utils/checkoutDeliveryHelpers";
import {
  calculateCarrierInsuranceForGroup,
  calculateCarrierShippingForGroup,
  countTechSmartGabineteUnits,
  isEstafetaAvailableForGroup,
  isPaqueteExpressAvailableForGroup,
} from "../utils/techsmartGabineteShipping";
import { TECHSMART_PROVIDER_ID } from "../utils/checkoutProviders";
import {
  DIGITAL_SHIPPING_METHOD,
  isDigitalDeliveryGroupKey,
  isDigitalOnlyGroup,
  maskEmail,
} from "../utils/digitalLicense";
import { deliveryGroupKeyFromProduct, resolveGroupedProductKey } from "../utils/checkoutValidation";
import { resolveProductBranchLabel } from "../utils/branchDisplay";
import style from "./opciones-entrega.module.css";
import ScrollableGroupProducts from "./ScrollableGroupProducts";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import CheckoutFlowSkeleton from "../components/skeleton/CheckoutFlowSkeleton";
import { usePrefetchRoute } from "../hooks/usePrefetchRoute";
import useDeliveryOptionsQuote from "../hooks/useDeliveryOptionsQuote";
import AssemblyPasswordInput from "../components/checkout/AssemblyPasswordInput";

const OpcionesEntrega = () => {
  useCheckoutGuard(CheckoutStep.OPCIONES_ENTREGA);

  const [pesoPaqueteExpress, setPesoPaqueteExpress] = useState<any[]>([]);
  const [showContent, setShowContent] = useState<boolean>(false);
  const [accountEmailMasked, setAccountEmailMasked] = useState("");
  const [highlightedGroupKeys, setHighlightedGroupKeys] = useState<string[]>(
    [],
  );
  const focusHighlightAppliedRef = useRef(false);
  const focusScrollDoneRef = useRef(false);
  /** Solo true si llegamos con keys del modal/alerta (no visita normal). */
  const focusFromReconfigRef = useRef(false);
  const { bottomSentinelRef, stickyActionsClassName } =
    useStickyCheckoutActions();

  useEffect(() => {
    setAccountEmailMasked(maskEmail(localStorage.getItem("email")));
  }, []);

  const {
    onRouterLink,
    formatCurrency,
    tarifasPaqueteExpress,
    totalPrice,
    calcPesoPaquete,
    productsToShow,
    startRouteLoader,
    cancelRouteLoader,
  } = useService();
  const {
    handleOnChangeOptionEnvio,
    handleRemoveAddress,
    handleChangeAddress,
    handleFormRegisterAddress,
    setIsEditAddress,
    optionEnvio,
    costoEnvioProductByZone,
    setCostoEnvioProductByZone,
    setOptionEnvio,
    loadingAddressUser,
    handleFormEditAddress,
    generateCostoByZone,
    addressByStore,
    setAddressByStore,
    handleOnChangeSeguroEnvio,
    seguroEnvio,
    showUbicationStore,
    shippingAdjustNotice,
    addressesHydrated,
    addressesError,
  } = useOpcionesEntrega();

  const { checkoutMode } = useStorage();
  const { saveDraft, savingDraft } = useCheckoutDraft();
  const { canPay } = useCheckoutAvailability();
  const {
    canGenerateQuote,
    loadingCotizacion,
    handleGenerateDeliveryQuote,
    showAssemblyPasswordField,
    assemblyPasswordError,
    assemblyPasswordInputId,
  } = useDeliveryOptionsQuote(productsToShow);
  const continuingRef = useRef(false);
  const [continuing, setContinuing] = useState(false);

  usePrefetchRoute("/forma-de-pago");
  useBeforeUnloadGuard(continuing || savingDraft);

  const {
    dataCart,
    dataUserAddress,
    setDataModal,
    setDataAddress,
    buyNowProduct,
    hasToken,
  } = useTheContext();

  // const productsToShow =
  //   checkoutMode === "buy_now" && buyNowProduct != null
  //     ? [buyNowProduct]
  //     : dataCart;

  const productsShippingKey = useMemo(
    () =>
      productsToShow
        ?.map(
          (p) =>
            `${p.idProduct}:${p.quantity}:${p.storeId ?? "null"}:${p.providerId}:${p.largo}:${p.width}:${p.height}`,
        )
        .join("|") ?? "",
    [productsToShow],
  );

  const optionEnvioKey = useMemo(
    () => JSON.stringify(optionEnvio ?? {}),
    [optionEnvio],
  );

  const addressByStoreKey = useMemo(
    () => JSON.stringify(addressByStore ?? {}),
    [addressByStore],
  );

  const productGroups = useMemo(() => {
    const groups: Record<
      string,
      { products: NonNullable<typeof productsToShow> }
    > = {};

    if (!productsToShow?.length) {
      return groups;
    }

    for (const product of productsToShow) {
      const groupKey = deliveryGroupKeyFromProduct(product);
      if (!groups[groupKey]) {
        groups[groupKey] = { products: [] };
      }
      groups[groupKey].products.push(product);
    }

    return groups;
  }, [productsShippingKey, productsToShow]);

  const syncShippingCosts = useMemo(() => {
    if (!optionEnvio || !productsToShow?.length) {
      return {} as Record<string, number>;
    }

    const costs: Record<string, number> = {};

    for (const [groupKey, envio] of Object.entries(optionEnvio)) {
      if (envio === "sucursal") {
        costs[groupKey] = 0;
        continue;
      }

      if (envio === "paqueteexpress" || envio === "estafeta") {
        const group = productGroups[groupKey];
        if (group) {
          costs[groupKey] = calculateCarrierShippingForGroup(
            group.products,
            envio,
          );
        }
      }
    }

    return costs;
  }, [optionEnvioKey, productGroups, productsToShow?.length, optionEnvio]);

  const coverageModalKeyRef = useRef<string | null>(null);
  const zoneFetchIdRef = useRef(0);

  useEffect(() => {
    if (!optionEnvio) {
      return;
    }

    const fetchId = ++zoneFetchIdRef.current;
    let cancelled = false;

    const fetchCostos = async () => {
      const nuevosCostos: Record<string, number> = { ...syncShippingCosts };

      for (const [groupKey, envio] of Object.entries(optionEnvio)) {
        if (envio !== "envioLeon") {
          continue;
        }

        const addressId = addressByStore[groupKey];
        if (!addressId) {
          continue;
        }

        const cost = await generateCostoByZone(Number(addressId));

        if (cancelled || fetchId !== zoneFetchIdRef.current) {
          return;
        }

        if (cost === null) {
          const address = dataUserAddress?.find(
            (addr) => Number(addr.idAddress) === Number(addressId),
          );
          const cityLabel = address?.city?.trim() || "seleccionada";
          const modalKey = `${groupKey}:${addressId}:${cityLabel}`;

          setOptionEnvio((prev) => {
            const newState = { ...prev };
            delete newState[groupKey];
            return newState;
          });
          setAddressByStore((prev) => {
            const newState = { ...prev };
            delete newState[groupKey];
            return newState;
          });
          setCostoEnvioProductByZone((prev) => {
            const newState = { ...prev };
            delete newState[groupKey];
            return newState;
          });

          if (coverageModalKeyRef.current !== modalKey) {
            coverageModalKeyRef.current = modalKey;
            setDataModal({
              isOpen: true,
              type: "warning",
              title: "Sin cobertura",
              message: `La ciudad (${cityLabel}) no tiene cobertura para Envío Personalizado. Se desmarcó esta opción.`,
              showActions: false,
              children: undefined,
              onClose: () => {
                coverageModalKeyRef.current = null;
                setDataModal((prev) => ({ ...prev, isOpen: false }));
              },
              onConfirm: () => {
                coverageModalKeyRef.current = null;
                setDataModal((prev) => ({ ...prev, isOpen: false }));
              },
            });
          }
          continue;
        }

        // Cotización ok: permitir avisar de nuevo si eligen otra ciudad sin cobertura.
        coverageModalKeyRef.current = null;
        nuevosCostos[groupKey] = cost;
      }

      if (cancelled || fetchId !== zoneFetchIdRef.current) {
        return;
      }

      setCostoEnvioProductByZone((prev) => {
        const keys = new Set([
          ...Object.keys(prev),
          ...Object.keys(nuevosCostos),
        ]);

        for (const key of keys) {
          if (prev[key] !== nuevosCostos[key]) {
            return { ...prev, ...nuevosCostos };
          }
        }

        return prev;
      });
    };

    void fetchCostos();

    return () => {
      cancelled = true;
    };
  }, [
    syncShippingCosts,
    optionEnvioKey,
    addressByStoreKey,
    generateCostoByZone,
    optionEnvio,
    addressByStore,
    dataUserAddress,
  ]);

  // Agrupar productos por storeId y providerId
  const groupedProducts: any[] = useMemo(() => {
    const groups: Record<string, any> = {};

    if (!productsToShow?.length) return [];

    productsToShow.forEach((product) => {
      const groupKey = deliveryGroupKeyFromProduct(product);

      if (!groups[groupKey]) {
        groups[groupKey] = {
          groupKey,
          storeId: product.storeId,
          providerId: product.providerId,
          products: [],
          total: 0,
        };
      }

      groups[groupKey].products.push(product);
      groups[groupKey].total += Number(product.price) * product.quantity;
    });

    return Object.values(groups);
  }, [productsToShow]);

  // Licencias digitales: forzar método "digital" (sin envío físico).
  useEffect(() => {
    if (!groupedProducts?.length) return;

    setOptionEnvio((prev) => {
      let changed = false;
      const next = { ...prev };

      for (const group of groupedProducts) {
        const groupKey = resolveGroupedProductKey(group);
        if (
          isDigitalDeliveryGroupKey(groupKey) ||
          isDigitalOnlyGroup(group.products)
        ) {
          if (next[groupKey] !== DIGITAL_SHIPPING_METHOD) {
            next[groupKey] = DIGITAL_SHIPPING_METHOD;
            changed = true;
          }
        } else if (next[groupKey] === DIGITAL_SHIPPING_METHOD) {
          next[groupKey] = "";
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [groupedProducts, setOptionEnvio]);

  useEffect(() => {
    if (!hasToken) {
      return;
    }
    loadingAddressUser();
  }, [hasToken]);

  // Auto-limpiar solo si el domicilio guardado ya no existe (eliminado).
  // Esperar a que /address/hasAddressUser termine: [] inicial no debe borrar la entrega.
  useEffect(() => {
    if (!addressesHydrated) return;
    if (!dataUserAddress || !addressByStore || Object.keys(addressByStore).length === 0) {
      return;
    }
    
    let hasChanges = false;
    const newAddressByStore = { ...addressByStore };
    const newOptionEnvio = { ...optionEnvio };

    for (const [groupKey, addressId] of Object.entries(newAddressByStore)) {
      if (addressId && addressId !== 0) {
        const address = dataUserAddress.find(
          (addr) => Number(addr.idAddress) === Number(addressId),
        );

        if (!address) {
          newAddressByStore[groupKey] = 0;
          if (
            newOptionEnvio[groupKey] === "paqueteexpress" ||
            newOptionEnvio[groupKey] === "estafeta" ||
            newOptionEnvio[groupKey] === "envioLeon"
          ) {
            newOptionEnvio[groupKey] = "";
          }
          hasChanges = true;
        }
      }
    }

    if (hasChanges) {
      setAddressByStore(newAddressByStore);
      setOptionEnvio(newOptionEnvio);
    }
  }, [addressesHydrated, dataUserAddress, addressByStore, optionEnvio]);


  useEffect(() => {
    async function fetchCalcPesoPaqueteExpress() {
      if (groupedProducts && groupedProducts.length > 0) {
        const allPesos: any[] = [];

        for (let group of groupedProducts) {
          const result = await calcPesoPaquete(group.products, group.storeId);
          allPesos.push(...result);
        }

        setPesoPaqueteExpress(allPesos); // Guardar TODOS los pesos por producto
      }
    }

    fetchCalcPesoPaqueteExpress();
  }, [groupedProducts]);

  useEffect(() => {
    if (productsToShow && productsToShow.length > 0) {
      setShowContent(true);
    }
  }, [productsToShow]);

  // Highlight solo con keys del modal/alerta de reconfig (no en visita normal).
  useEffect(() => {
    if (!showContent || !groupedProducts?.length) return;
    if (focusHighlightAppliedRef.current) return;

    const groupKeys = groupedProducts.map((group: any) =>
      resolveGroupedProductKey(group),
    );
    const fromReconfig = peekDeliveryReconfigFocusKeys().filter((key) =>
      groupKeys.includes(key),
    );

    // Sin keys → no tocar highlight ni scroll (flujo / restore intactos).
    if (!fromReconfig.length) {
      if (!peekDeliveryReconfigFocusKeys().length) {
        focusHighlightAppliedRef.current = true;
        focusScrollDoneRef.current = true;
      }
      return;
    }

    focusHighlightAppliedRef.current = true;
    focusFromReconfigRef.current = true;
    setHighlightedGroupKeys(fromReconfig);
  }, [showContent, groupedProducts]);

  // Scroll forzado únicamente en llegada por reconfig (modal / alerta).
  useEffect(() => {
    if (!showContent || focusScrollDoneRef.current) return;
    if (!focusFromReconfigRef.current) return;
    if (!highlightedGroupKeys.length) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 60;
    let timerId = 0;
    let followUpId = 0;

    const offsetFor = () => {
      const container = document.getElementById("scroll-container");
      return container ? Math.max(24, container.clientHeight * 0.12) : 24;
    };

    const isTargetMostlyVisible = (target: HTMLElement) => {
      const container = document.getElementById("scroll-container");
      if (!container) return false;
      const cRect = container.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      return tRect.top >= cRect.top + 8 && tRect.top <= cRect.top + cRect.height * 0.45;
    };

    const runScroll = (target: HTMLElement) => {
      // Solo interrumpe restore en este camino de reconfig.
      endScrollRestoration();
      if (!isTargetMostlyVisible(target)) {
        scrollAppToElement(target, {
          behavior: "smooth",
          offsetPx: offsetFor(),
          force: true,
        });
      }
      // Segunda pasada por si un reassert tardío devolvió a top.
      followUpId = window.setTimeout(() => {
        if (cancelled) return;
        if (!isTargetMostlyVisible(target)) {
          scrollAppToElement(target, {
            behavior: "smooth",
            offsetPx: offsetFor(),
            force: true,
          });
        }
        clearDeliveryReconfigFocusKeys();
        focusScrollDoneRef.current = true;
      }, 180);
    };

    const tryScroll = () => {
      if (cancelled) return;
      attempts += 1;

      const target = document.getElementById(
        `delivery-group-${highlightedGroupKeys[0]}`,
      );
      const restoreBusy = isScrollRestoring();

      if (target && !restoreBusy) {
        runScroll(target);
        return;
      }

      if (attempts >= maxAttempts) {
        if (target) runScroll(target);
        else {
          clearDeliveryReconfigFocusKeys();
          focusScrollDoneRef.current = true;
        }
        return;
      }

      timerId = window.setTimeout(tryScroll, 50);
    };

    timerId = window.setTimeout(tryScroll, 50);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      window.clearTimeout(followUpId);
    };
  }, [showContent, highlightedGroupKeys]);

  // Quita el brillo de un bloque en cuanto ya tiene método de envío.
  useEffect(() => {
    if (!optionEnvio) return;

    setHighlightedGroupKeys((prev) => {
      if (!prev.length) return prev;
      const next = prev.filter(
        (key) => !isConfiguredShippingMethod(optionEnvio[key]),
      );
      if (
        next.length === prev.length &&
        next.every((key, index) => key === prev[index])
      ) {
        return prev;
      }
      return next;
    });
  }, [optionEnvio, optionEnvioKey]);

  return (
    <section>
      {showContent === true ? (
        <>
          {productsToShow && productsToShow?.length > 0 ? (
            <>
              <aside
                className={style.deliveryLegend}
                aria-label="Verificación de bodegas"
              >
                <span className={style.deliveryLegendIcon} aria-hidden>
                  <MdSchedule size={22} />
                </span>
                <p className={style.deliveryLegendText}>
                  Verifica que hayas seleccionado los{" "}
                  <strong>productos de las bodegas correctas</strong> para
                  que tu pedido no tenga retraso de entrega.
                </p>
              </aside>
              <TimelineComponent activeStep={1} />
            </>
          ) : null}
          <DeliveryReconfigAlert />
          <CheckoutAvailabilityAlert />
          {shippingAdjustNotice ? (
            <Alert severity="info" className="w-[90%] mx-auto my-3">
              {shippingAdjustNotice}
            </Alert>
          ) : null}
          {addressesError ? (
            <Alert
              severity="error"
              className="w-[90%] mx-auto my-3"
              action={
                <button
                  type="button"
                  className="underline text-sm font-semibold"
                  onClick={() => void loadingAddressUser()}
                >
                  Reintentar
                </button>
              }
            >
              {addressesError}
            </Alert>
          ) : null}
          {productsToShow && productsToShow?.length > 0 ? ( //antes dataCart
            groupedProducts.map((group: any) => {
              // Crear una clave única para el grupo
              const groupKey = resolveGroupedProductKey(group);
              const techSmartGabineteCount = countTechSmartGabineteUnits(
                group.products,
              );
              const showTechSmartGabineteNotice =
                Number(group.providerId) === TECHSMART_PROVIDER_ID &&
                techSmartGabineteCount > 0;
              const digitalOnly =
                isDigitalDeliveryGroupKey(groupKey) ||
                isDigitalOnlyGroup(group.products);

              const groupTotal = group.products.reduce((sum: number, p: any) => sum + (Number(p.price) * (p.quantity || 1)), 0);

              const isHighlighted = highlightedGroupKeys.includes(groupKey);
              const branchLabel = digitalOnly
                ? "Licencias de software"
                : resolveProductBranchLabel(
                    group.products?.[0],
                    group.storeId,
                  );

              return (
                <div
                  key={groupKey}
                  id={`delivery-group-${groupKey}`}
                  data-cy={`delivery-group-${groupKey}`}
                  data-highlighted={isHighlighted ? "true" : "false"}
                  className={`container-tabla w-[90%] mx-auto my-3 ${
                    isHighlighted ? style.deliveryGroupHighlight : ""
                  }`}
                >
                  <div className={style.deliveryGroupHeader}>
                    <ImgWithFallback
                      src="/logo_blanco_pcinbox.png"
                      width={70}
                      height={70}
                      className={style.deliveryGroupLogo}
                      loading="lazy"
                    />
                    <span className={style.deliveryGroupBranchName}>
                      <MdStore size={18} aria-hidden />
                      {branchLabel}
                    </span>
                    <div className={style.deliveryGroupHeaderBadges}>
                      {isHighlighted ? (
                        <span
                          className={style.deliveryGroupHighlightBadge}
                          data-cy="delivery-group-focus-badge"
                        >
                          Configurar entrega
                        </span>
                      ) : null}
                      {digitalOnly ? (
                        <span className={style.deliveryGroupHighlightBadge}>
                          Digital
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className={style.contentTablaOpcionesEntrega}>
                    <div className={style.deliveryGroupGrid}>
                      <ScrollableGroupProducts products={group.products} />

                      <div className={`${style.shippingOptions} opcion-de-envio`}>
                        {digitalOnly ? (
                          <div className="flex flex-col gap-3">
                            <div className={style.shippingOptionRow}>
                              <input
                                type="radio"
                                name={`envio-${groupKey}`}
                                id={`digital-${groupKey}`}
                                value={DIGITAL_SHIPPING_METHOD}
                                className={style.shippingOptionRadio}
                                checked={
                                  optionEnvio[groupKey] ===
                                  DIGITAL_SHIPPING_METHOD
                                }
                                onChange={(event) =>
                                  handleOnChangeOptionEnvio(event, groupKey)
                                }
                              />
                              <label
                                className={style.shippingOptionLabel}
                                htmlFor={`digital-${groupKey}`}
                              >
                                <span className={style.shippingOptionBrand}>
                                  <span className={style.shippingOptionIcon}>
                                    <MdEmail size={22} color="#BB3D4B" />
                                  </span>
                                  <span className={style.shippingOptionName}>
                                    Entrega digital
                                  </span>
                                </span>
                              </label>
                            </div>
                            <Alert severity="info">
                              Esta compra es de licencia(s) digital(es). No
                              requiere envío físico. Cuando tu pago esté
                              confirmado, el equipo PCinBOX enviará la
                              información de activación al correo{" "}
                              <strong>
                                {accountEmailMasked || "tu***@***.com"}
                              </strong>
                              .
                              <span className="block mt-2 text-sm">
                                Si deseas recibir la licencia en otro correo,
                                contacta a PCinBOX antes o después de tu compra.
                              </span>
                            </Alert>
                          </div>
                        ) : null}

                        {!digitalOnly ? (
                        <>
                        <div className={style.shippingOptionRow}>
                          <input
                            type="radio"
                            name={`envio-${groupKey}`}
                            id={`sucursal-${groupKey}`}
                            value="sucursal"
                            className={style.shippingOptionRadio}
                            checked={optionEnvio[groupKey] === "sucursal"}
                            onChange={(event) =>
                              handleOnChangeOptionEnvio(event, groupKey)
                            }
                          />
                          <div className={style.shippingOptionLabel}>
                            <label
                              className={style.shippingOptionBrand}
                              htmlFor={`sucursal-${groupKey}`}
                            >
                              <span className={style.shippingOptionIcon} aria-hidden>
                                <MdStore size={24} color="gray" />
                              </span>
                              <span className={style.shippingOptionName}>
                                Recoger en sucursal (PCinBOX-LEÓN)
                              </span>
                            </label>
                            <button
                              type="button"
                              className={style.shippingOptionLink}
                              onClick={() => {
                                showUbicationStore(String("PCinBOX-León"));
                              }}
                            >
                              <MdLocationOn size={18} />
                              Ver Ubicación
                            </button>
                          </div>
                        </div>

                        {supportsPcinboxCustomShipping(group?.providerId) &&
                          groupTotal > 5000 &&
                          dataUserAddress ? (
                          <>
                            <ImgWithFallback
                              src="/compra_segura_gris.png"
                              width="150"
                              height="150"
                              style={{
                                objectFit: "contain",
                                marginTop: "10px",
                              }}
                            />
                          </>
                        ) : null}
                        {groupTotal < 5000 &&
                          supportsPcinboxCustomShipping(group?.providerId) ? (
                          <Alert severity="info" className="mt-3">
                            Para que la empresa{" "}
                            <span
                              style={{ fontWeight: "bold", color: "black" }}
                            >
                              PCinBOX
                            </span>{" "}
                            realice el envío a tu domicilio, el monto mínimo de
                            compra debe ser de{" "}
                            <span
                              style={{ fontWeight: "bold", color: "black" }}
                            >
                              $5,000 pesos
                            </span>
                            . Este servicio aplica únicamente para León y zonas
                            específicas.
                          </Alert>
                        ) : null}
                        {groupTotal >= 5000 &&
                          supportsPcinboxCustomShipping(group.providerId) && (
                            <div className={style.shippingOptionRow}>
                              <input
                                type="radio"
                                name={`envio-${groupKey}`}
                                id={`envio-${groupKey}`}
                                value="envioLeon"
                                className={style.shippingOptionRadio}
                                checked={optionEnvio[groupKey] === "envioLeon"}
                                onChange={(event) =>
                                  handleOnChangeOptionEnvio(event, groupKey)
                                }
                                onClick={(event) => {
                                  if (optionEnvio[groupKey] === "envioLeon") {
                                    handleOnChangeOptionEnvio(
                                      event as any,
                                      groupKey,
                                    );
                                  }
                                }}
                              />
                              <label
                                className={style.shippingOptionLabel}
                                htmlFor={`envio-${groupKey}`}
                              >
                                <span className={style.shippingOptionBrand}>
                                  <span
                                    className={style.shippingOptionIcon}
                                    aria-hidden
                                  >
                                    <MdDirectionsCar size={24} />
                                  </span>
                                  <span className={style.shippingOptionName}>
                                    Envío personalizado por parte de PCinBOX
                                  </span>
                                </span>
                                <span className={style.shippingOptionPrice}>
                                  {optionEnvio[groupKey] === "envioLeon" &&
                                  costoEnvioProductByZone[groupKey] !==
                                    undefined
                                    ? costoEnvioProductByZone[groupKey] === 0
                                      ? "Gratis"
                                      : formatCurrency(
                                          Number(
                                            costoEnvioProductByZone[groupKey],
                                          ),
                                        )
                                    : ""}
                                </span>
                              </label>
                            </div>
                          )}

                        {showTechSmartGabineteNotice &&
                          supportsCourierShipping(group.providerId) && (
                          <Alert severity="info" className="my-3">
                            <strong>Importante</strong>{" "}
                            en este grupo tienes{" "}
                            <strong>{techSmartGabineteCount}</strong> gabinete(s)
                            {techSmartGabineteCount === 1 ? "" : "s"}. Si
                            eliges <strong>Paquete Express</strong> o{" "}
                            <strong>Estafeta</strong>, se cobra un{" "}
                            <strong>envío por cada gabinete</strong>. Si
                            contratas <strong>seguro de envío</strong>, también
                            se calcula{" "}
                            <strong>por separado para cada gabinete</strong>;
                            el resto de productos del grupo comparten un solo
                            envío y un solo seguro.
                          </Alert>
                        )}

                        {supportsCourierShipping(group.providerId) && (
                          <>
                            {(() => {
                              const peAvailable =
                                isPaqueteExpressAvailableForGroup(
                                  group.products,
                                );
                              const estafetaAvailable =
                                isEstafetaAvailableForGroup(group.products);
                              const peShippingCost =
                                calculateCarrierShippingForGroup(
                                  group.products,
                                  "paqueteexpress",
                                );

                              return (
                                <>
                                  {peAvailable && (
                                    <div className={style.shippingOptionRow}>
                                      <input
                                        type="radio"
                                        className={style.shippingOptionRadio}
                                        name={`envio-pe-${groupKey}`}
                                        id={`envio-pe-${groupKey}`}
                                        value="paqueteexpress"
                                        checked={
                                          optionEnvio[groupKey] ===
                                          "paqueteexpress"
                                        }
                                        onChange={(event) =>
                                          handleOnChangeOptionEnvio(
                                            event,
                                            groupKey,
                                          )
                                        }
                                        onClick={(event) => {
                                          if (
                                            optionEnvio[groupKey] ===
                                            "paqueteexpress"
                                          ) {
                                            handleOnChangeOptionEnvio(
                                              event as any,
                                              groupKey,
                                            );
                                          }
                                        }}
                                      />

                                      <label
                                        className={style.shippingOptionLabel}
                                        htmlFor={`envio-pe-${groupKey}`}
                                      >
                                        <span className={style.shippingOptionBrand}>
                                          <ImgWithFallback
                                            src="/paqueteexpress.png"
                                            className={style.shippingOptionLogo}
                                            loading="lazy"
                                          />
                                          <span className={style.shippingOptionName}>
                                            Paquete Express
                                          </span>
                                        </span>
                                        <span className={style.shippingOptionPrice}>
                                          {formatCurrency(peShippingCost)}
                                        </span>
                                      </label>
                                    </div>
                                  )}
                                  {!peAvailable && (
                                    <Alert severity="warning">
                                      El volumen de algún paquete excede el
                                      límite de Paquete Express
                                    </Alert>
                                  )}
                                  {optionEnvio[groupKey] ===
                                    "paqueteexpress" &&
                                    peAvailable && (
                                      <div className={style.insuranceAlert}>
                                        <div className={style.insuranceAlertHeader}>
                                          <p className={style.insuranceAlertTitle}>
                                            ¿Deseas seguro de envío?
                                          </p>
                                          <span className={style.insuranceAlertPrice}>
                                            {(() => {
                                              if (
                                                seguroEnvio[groupKey]
                                                  ?.required === "no"
                                              ) {
                                                return formatCurrency(0);
                                              }

                                              const insuranceCost =
                                                seguroEnvio[groupKey]?.costo ??
                                                calculateCarrierInsuranceForGroup(
                                                  group.products,
                                                );

                                              return formatCurrency(
                                                insuranceCost,
                                              );
                                            })()}
                                          </span>
                                        </div>

                                        <div className={style.insuranceAlertChoices}>
                                          <label
                                            className={style.insuranceChoice}
                                            htmlFor={`seguro-si-${groupKey}`}
                                          >
                                            <input
                                              type="radio"
                                              name={`seguro-${groupKey}`}
                                              id={`seguro-si-${groupKey}`}
                                              value="si"
                                              checked={
                                                seguroEnvio[groupKey]
                                                  ?.required === "si"
                                              }
                                              onChange={(event) => {
                                                handleOnChangeSeguroEnvio(
                                                  event,
                                                  groupKey,
                                                );
                                              }}
                                            />
                                            SI
                                          </label>

                                          <label
                                            className={style.insuranceChoice}
                                            htmlFor={`seguro-no-${groupKey}`}
                                          >
                                            <input
                                              type="radio"
                                              name={`seguro-${groupKey}`}
                                              id={`seguro-no-${groupKey}`}
                                              value="no"
                                              checked={
                                                seguroEnvio[groupKey]
                                                  ?.required === "no"
                                              }
                                              onChange={(event) => {
                                                handleOnChangeSeguroEnvio(
                                                  event,
                                                  groupKey,
                                                );
                                              }}
                                            />
                                            NO
                                          </label>
                                        </div>
                                      </div>
                                    )}
                                  {estafetaAvailable && (
                                    <>
                                      <div className={style.shippingOptionRow}>
                                        <input
                                          type="radio"
                                          className={style.shippingOptionRadio}
                                          name={`envio-e-${groupKey}`}
                                          id={`envio-e-${groupKey}`}
                                          value="estafeta"
                                          checked={
                                            optionEnvio[groupKey] ===
                                            "estafeta"
                                          }
                                          onChange={(event) =>
                                            handleOnChangeOptionEnvio(
                                              event,
                                              groupKey,
                                            )
                                          }
                                          onClick={(event) => {
                                            if (
                                              optionEnvio[groupKey] ===
                                              "estafeta"
                                            ) {
                                              handleOnChangeOptionEnvio(
                                                event as any,
                                                groupKey,
                                              );
                                            }
                                          }}
                                        />

                                        <label
                                          className={style.shippingOptionLabel}
                                          htmlFor={`envio-e-${groupKey}`}
                                        >
                                          <span className={style.shippingOptionBrand}>
                                            <ImgWithFallback
                                              src="/estafeta.png"
                                              className={style.shippingOptionLogo}
                                              loading="lazy"
                                            />
                                            <span className={style.shippingOptionName}>
                                              Estafeta
                                            </span>
                                          </span>
                                          <span className={style.shippingOptionPrice}>
                                            {formatCurrency(
                                              calculateCarrierShippingForGroup(
                                                group.products,
                                                "estafeta",
                                              ),
                                            )}
                                          </span>
                                        </label>
                                      </div>

                                      {optionEnvio[groupKey] ===
                                        "estafeta" && (
                                          <div className={style.insuranceAlert}>
                                            <div className={style.insuranceAlertHeader}>
                                              <p className={style.insuranceAlertTitle}>
                                                ¿Deseas seguro de envío?
                                              </p>
                                              <span className={style.insuranceAlertPrice}>
                                                {(() => {
                                                  if (
                                                    seguroEnvio[groupKey]
                                                      ?.required === "no"
                                                  ) {
                                                    return formatCurrency(0);
                                                  }

                                                  const insuranceCost =
                                                    seguroEnvio[groupKey]
                                                      ?.costo ??
                                                    calculateCarrierInsuranceForGroup(
                                                      group.products,
                                                    );

                                                  return formatCurrency(
                                                    insuranceCost,
                                                  );
                                                })()}
                                              </span>
                                            </div>

                                            <div className={style.insuranceAlertChoices}>
                                              <label
                                                className={style.insuranceChoice}
                                                htmlFor={`seguro-si-estafeta-${groupKey}`}
                                              >
                                                <input
                                                  type="radio"
                                                  name={`seguro-${groupKey}`}
                                                  id={`seguro-si-estafeta-${groupKey}`}
                                                  value="si"
                                                  checked={
                                                    seguroEnvio[groupKey]
                                                      ?.required === "si"
                                                  }
                                                  onChange={(event) => {
                                                    handleOnChangeSeguroEnvio(
                                                      event,
                                                      groupKey,
                                                    );
                                                  }}
                                                />
                                                SI
                                              </label>

                                              <label
                                                className={style.insuranceChoice}
                                                htmlFor={`seguro-no-estafeta-${groupKey}`}
                                              >
                                                <input
                                                  type="radio"
                                                  name={`seguro-${groupKey}`}
                                                  id={`seguro-no-estafeta-${groupKey}`}
                                                  value="no"
                                                  checked={
                                                    seguroEnvio[groupKey]
                                                      ?.required === "no"
                                                  }
                                                  onChange={(event) => {
                                                    handleOnChangeSeguroEnvio(
                                                      event,
                                                      groupKey,
                                                    );
                                                  }}
                                                />
                                                NO
                                              </label>
                                            </div>
                                          </div>
                                        )}
                                    </>
                                  )}
                                </>
                              );
                            })()}
                          </>
                        )
                        }
                        </>
                        ) : null}

                        <hr />
                      </div>
                    </div>
                  </div>

                  {!digitalOnly ? (
                  <div className="w-full flex justify-end my-4">
                    <button
                      type="button"
                      onClick={() => {
                        handleFormRegisterAddress(groupKey);
                      }}
                      className={style.addAddressBtn}
                    >
                      <span className={style.addAddressIcon} aria-hidden>
                        <MdAddLocationAlt size={18} />
                      </span>
                      Agregar domicilio
                    </button>
                  </div>
                  ) : null}

                  {!digitalOnly &&
                    optionEnvio[groupKey] !== "sucursal" &&
                    optionEnvio[groupKey] !== "sucursalExt" &&
                    optionEnvio[groupKey] !== DIGITAL_SHIPPING_METHOD &&
                    dataUserAddress &&
                    dataUserAddress.length > 0 &&
                    dataUserAddress.map((selectedAddress) => {
                      if (
                        selectedAddress.idAddress == addressByStore[groupKey]
                      ) {
                        return (
                            <div
                              className={style.selectedAddressCard}
                              key={`${groupKey}-${selectedAddress?.idAddress}`}
                            >
                              <button
                                type="button"
                                className={style.selectedAddressClose}
                                aria-label="Quitar domicilio seleccionado"
                                onClick={() => {
                                  setAddressByStore((prev) => {
                                    const newState = { ...prev };
                                    delete newState[groupKey];
                                    return newState;
                                  });

                                  setOptionEnvio((prev) => {
                                    const newState = { ...prev };
                                    delete newState[groupKey];
                                    return newState;
                                  });

                                  setCostoEnvioProductByZone((prev) => {
                                    const newState = { ...prev };
                                    delete newState[groupKey];
                                    return newState;
                                  });
                                }}
                              >
                                <MdClose size={22} />
                              </button>

                              <span className={style.selectedAddressTitle}>
                                Seleccionaste el domicilio:
                              </span>

                              <div className={style.selectedAddressBody}>
                                <CheckCircle
                                  size={18}
                                  className="text-[#BB3D4B] flex-shrink-0 mt-0.5"
                                />
                                <div className={style.selectedAddressText}>
                                  <p className={style.selectedAddressStreet}>
                                    {selectedAddress.street} #
                                    {selectedAddress.noExt}
                                    {selectedAddress.noInt &&
                                      ` Int. ${selectedAddress.noInt}`}
                                  </p>
                                  <p className={style.selectedAddressMeta}>
                                    {selectedAddress.cologne},{" "}
                                    {selectedAddress.city} • CP{" "}
                                    {selectedAddress.postalCode}
                                  </p>
                                </div>
                              </div>

                              <div className={style.selectedAddressActions}>
                                <a
                                  role="button"
                                  className={`${style.selectedAddressAction} ${style.selectedAddressActionEdit}`}
                                  onClick={() => {
                                    setIsEditAddress({
                                      edit: true,
                                      idAddress: selectedAddress.idAddress,
                                    });
                                    setDataAddress({
                                      city: selectedAddress.city,
                                      cologne: selectedAddress.cologne,
                                      country: selectedAddress.country,
                                      noExt: selectedAddress.noExt,
                                      phone1: selectedAddress.phone1,
                                      phone2: selectedAddress.phone2,
                                      state: selectedAddress.state,
                                      street: selectedAddress.street,
                                      noInt: selectedAddress.noInt,
                                      codePostal: Number(
                                        selectedAddress.postalCode,
                                      ),
                                    });

                                    handleFormEditAddress(selectedAddress);
                                  }}
                                >
                                  Editar
                                </a>

                                <a
                                  role="button"
                                  className={`${style.selectedAddressAction} ${style.selectedAddressActionChange}`}
                                  onClick={() =>
                                    handleChangeAddress(groupKey)
                                  }
                                >
                                  Cambiar a otro domicilio
                                </a>

                                <a
                                  role="button"
                                  className={`${style.selectedAddressAction} ${style.selectedAddressActionDelete}`}
                                  onClick={() =>
                                    handleRemoveAddress(selectedAddress)
                                  }
                                >
                                  Eliminar domicilio del sistema
                                </a>
                              </div>
                            </div>
                        );
                      }
                      return null;
                    })}
                </div>
              );
            })
          ) : (
            <EmptyState
              title="No hay datos para mostrar"
              description="Agrega productos al carrito para configurar la entrega."
              icon="orders"
            />
          )}
          {productsToShow && productsToShow?.length > 0 ? ( //Antes dataCart
            <div className={`w-full flex flex-col sm:flex-row justify-end items-center gap-3 sm:gap-5 ${stickyActionsClassName}`}>
              {canGenerateQuote && showAssemblyPasswordField ? (
                <AssemblyPasswordInput
                  inputId={assemblyPasswordInputId}
                  error={assemblyPasswordError}
                  onConfirm={() =>
                    handleGenerateDeliveryQuote({
                      products: productsToShow,
                      optionEnvio,
                      seguroEnvio,
                      addressByStore,
                      costoEnvioProductByZone,
                      addresses: dataUserAddress,
                    })
                  }
                />
              ) : null}
              <button
                onClick={() => onRouterLink("/confirma-productos")}
                className="border-2 border-[#B92B3D] bg-white text-[#B92B3D] font-semibold py-2 px-5 rounded hover:bg-[#fff5f6] transition-colors w-full sm:w-auto text-center"
                data-cy="checkout-back"
              >
                Atrás
              </button>
              {canGenerateQuote ? (
                <button
                  type="button"
                  disabled={loadingCotizacion || continuing || savingDraft}
                  onClick={() =>
                    handleGenerateDeliveryQuote({
                      products: productsToShow,
                      optionEnvio,
                      seguroEnvio,
                      addressByStore,
                      costoEnvioProductByZone,
                      addresses: dataUserAddress,
                    })
                  }
                  className="relative w-full rounded bg-[#666666] px-4 py-2 text-center text-white sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
                  data-cy="checkout-delivery-generate-quote"
                  aria-busy={loadingCotizacion}
                >
                  <LoadingButtonContent loading={loadingCotizacion}>
                    Generar cotización
                  </LoadingButtonContent>
                </button>
              ) : null}
              <button
                className="bg-[#B92B3D] py-2 px-5 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto text-center"
                data-cy="checkout-delivery-continue"
                disabled={!canPay || continuing || savingDraft}
                aria-busy={continuing || savingDraft}
                onClick={async () => {
                  if (continuingRef.current || continuing || savingDraft) return;
                  if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
                    return;
                  }

                  if (!hasToken) {
                    openSessionExpiredModal(setDataModal);
                    return;
                  }

                  // ✅ SOLUCIÓN: Verificar que CADA grupo ACTUAL tenga opción seleccionada
                  // No importa si hay opciones "sobrantes" de grupos eliminados
                  const missingOptionsGroups: string[] = [];

                  const allOptionsSelected = groupedProducts.every(
                    (group: any) => {
                      const groupKey = resolveGroupedProductKey(group);
                      const selectedOption = optionEnvio[groupKey];

                      if (!selectedOption || selectedOption === "") {
                        // Obtener nombre del primer producto del grupo para el mensaje
                        const productName =
                          group.products[0]?.name || "Producto";
                        missingOptionsGroups.push(productName);
                        return false;
                      }
                      return true;
                    },
                  );

                  if (!allOptionsSelected) {
                    setDataModal({
                      isOpen: true,
                      type: "error",
                      message: `Falta seleccionar método de entrega para: ${missingOptionsGroups.join(", ")}`,
                      title: "Métodos de entrega faltantes",
                      onClose: () => {
                        setDataModal((prev) => ({ ...prev, isOpen: false }));
                      },
                      onConfirm: () => {
                        setDataModal((prev) => ({ ...prev, isOpen: false }));
                      },
                    });
                    return;
                  }

                  // ✅ Verificar seguros para paqueteexpress y estafeta
                  for (const group of groupedProducts) {
                    const groupKey = resolveGroupedProductKey(group);
                    const shippingMethod = optionEnvio[groupKey];

                    if (
                      shippingMethod === "paqueteexpress" ||
                      shippingMethod === "estafeta"
                    ) {
                      const seguro = seguroEnvio[groupKey];

                      if (!seguro || !seguro.required) {
                        const productName =
                          group.products[0]?.name || "Producto";
                        setDataModal({
                          isOpen: true,
                          type: "error",
                          message: `Seleccione si desea agregar seguro o no al envío por ${shippingMethod} de: ${productName}`,
                          title: "Seguro de envío faltante",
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
                    }
                  }

                  // ✅ Verificar que haya un domicilio seleccionado si el método lo requiere
                  for (const group of groupedProducts) {
                    const groupKey = resolveGroupedProductKey(group);
                    const shippingMethod = optionEnvio[groupKey];
                    const addressId = addressByStore[groupKey];

                    if (
                      shippingMethod === "paqueteexpress" ||
                      shippingMethod === "estafeta" ||
                      shippingMethod === "envioLeon"
                    ) {
                      const isValidAddress =
                        dataUserAddress &&
                        dataUserAddress.some(
                          (addr: any) =>
                            Number(addr.idAddress) === Number(addressId),
                        );

                      if (!addressId || addressId === 0 || !isValidAddress) {
                        const productName = group.products[0]?.name || "Producto";
                        setDataModal({
                          isOpen: true,
                          type: "error",
                          message: `Debe tener un domicilio seleccionado para enviar: ${productName}`,
                          title: "Domicilio faltante",
                          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
                          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
                        });
                        return;
                      }
                    }
                  }


                  continuingRef.current = true;
                  setContinuing(true);
                  startRouteLoader();
                  try {
                    const deliveryGroups: Record<string, any> = {};

                    groupedProducts.forEach((group: any) => {
                      const groupKey = resolveGroupedProductKey(group);
                      const shippingMethod = optionEnvio[groupKey];
                      const seguro = seguroEnvio[groupKey];
                      const theAddressByStore = addressByStore[groupKey];

                      deliveryGroups[groupKey] = {
                        shipping_method: shippingMethod,
                        idAddress: theAddressByStore || null,
                        wantsInsurance: seguro?.required ?? null,
                      };
                    });

                    await saveDraft({
                      checkoutMode: checkoutMode as "cart" | "buy_now",
                      checkoutStep: CheckoutStep.FORMA_DE_PAGO,
                      deliveryGroups,
                      buyNow:
                        checkoutMode === "buy_now" && buyNowProduct
                          ? {
                              idProduct: buyNowProduct.idProduct,
                              quantity: Number(buyNowProduct.quantity),
                              storeId: buyNowProduct.storeId ?? null,
                            }
                          : null,
                    });

                    setCheckoutStep(CheckoutStep.FORMA_DE_PAGO);

                    onRouterLink("/forma-de-pago");
                  } catch {
                    continuingRef.current = false;
                    setContinuing(false);
                    cancelRouteLoader();
                    openActionErrorModal(setDataModal, {
                      title: "No se pudo continuar",
                      message:
                        "No pudimos guardar tus opciones de entrega. Revisa tu conexión e intenta de nuevo.",
                    });
                  }
                }}
              >
                <LoadingButtonContent loading={continuing || savingDraft}>
                  Continuar
                </LoadingButtonContent>
              </button>
            </div>
          ) : (
            ""
          )}
          {/* Elemento fantasma al final para detectar cuando el scroll llega al final */}
          <div ref={bottomSentinelRef} style={{ height: "1px", width: "100%" }} />
        </>
      ) : dataCart?.length || buyNowProduct ? (
        <CheckoutFlowSkeleton activeStep={1} />
      ) : (
        <EmptyState
          title="No hay datos para mostrar"
          description="Agrega productos al carrito para configurar la entrega."
          icon="orders"
        />
      )}
    </section>
  );
};

export default OpcionesEntrega;
