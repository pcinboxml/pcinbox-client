"use client";

import {
  MdClose,
  MdDirectionsCar,
  MdEmail,
  MdLocationOn,
  MdStore,
} from "react-icons/md";
import TimelineComponent from "../components/timeline/TimelineComponent";
import useService from "../services/useService";
import { useTheContext } from "../services/globalContext";
import { Alert } from "@mui/material";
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
  groupHasDigitalLicense,
  isDigitalOnlyGroup,
  maskEmail,
} from "../utils/digitalLicense";
import style from "./opciones-entrega.module.css";
import ScrollableGroupProducts from "./ScrollableGroupProducts";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";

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
  } = useService();
  const {
    handleOnChangeOptionEnvio,
    handleRemoveAddress,
    handleChangeAddress,
    handleFormRegisterAddress,
    setIsEditAddress,
    // getValuesStorage,
    getValuesStorage2,
    optionEnvio,
    costoEnvioProductByZone,
    setCostoEnvioProductByZone,
    setOptionEnvio,
    loadingAddressUser,
    handleFormEditAddress,
    generateCostoByZone,
    CIUDADES_ENVIO_PERSONALIZADO,
    addressByStore,
    setAddressByStore,
    handleOnChangeSeguroEnvio,
    seguroEnvio,
    showUbicationStore,
    shippingAdjustNotice,
  } = useOpcionesEntrega();

  const { checkoutMode } = useStorage();
  const { saveDraft } = useCheckoutDraft();
  const { canPay } = useCheckoutAvailability();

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
      const groupKey = `${product.storeId ?? "null"}-${product.providerId}`;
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

  useEffect(() => {
    if (!optionEnvio) {
      return;
    }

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
        if (cost === null) {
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
          continue;
        }
        nuevosCostos[groupKey] = cost;
      }

      if (cancelled) {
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
      // Crear una clave única basada en storeId y providerId
      const groupKey = `${product.storeId || "null"}-${product.providerId}`;

      if (!groups[groupKey]) {
        groups[groupKey] = {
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
        const groupKey = `${group.storeId || "null"}-${group.providerId}`;
        if (isDigitalOnlyGroup(group.products)) {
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
    getValuesStorage2();
  }, [hasToken]);

  // ✅ Auto-limpiar opciones de envío y domicilios si el domicilio guardado ya no existe (fue eliminado)
  useEffect(() => {
    if (!dataUserAddress || !addressByStore || Object.keys(addressByStore).length === 0) return;
    
    let hasChanges = false;
    let showWarning = false;
    const newAddressByStore = { ...addressByStore };
    const newOptionEnvio = { ...optionEnvio };

    for (const [groupKey, addressId] of Object.entries(newAddressByStore)) {
      if (addressId && addressId !== 0) {
        const address = dataUserAddress.find((addr) => addr.idAddress === addressId);
        
        let isValid = !!address;
        let wasEnvioLeonInvalidated = false;
        
        if (address && newOptionEnvio[groupKey] === "envioLeon") {
           // Si editaron el domicilio y le cambiaron la ciudad, ya no es válido para envío personalizado
           isValid = CIUDADES_ENVIO_PERSONALIZADO.includes(address.city);
           if (!isValid) {
             wasEnvioLeonInvalidated = true;
           }
        }

        if (!isValid) {
          if (wasEnvioLeonInvalidated) {
             showWarning = true;
          }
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
      if (showWarning) {
        setDataModal({
          isOpen: true,
          type: "warning",
          title: "Domicilio no válido",
          message: "El domicilio que editaste ya no se encuentra en una zona válida para el Envío Personalizado. Se ha desmarcado esta opción.",
          showActions: false,
          children: undefined,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      }
      setAddressByStore(newAddressByStore);
      setOptionEnvio(newOptionEnvio);
    }
  }, [dataUserAddress, addressByStore, optionEnvio]);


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

    const groupKeys = groupedProducts.map(
      (group: any) => `${group.storeId || "null"}-${group.providerId}`,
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
          {productsToShow && productsToShow?.length > 0 ? ( //antes dataCart
            <TimelineComponent activeStep={1} />
          ) : null}
          <DeliveryReconfigAlert />
          <CheckoutAvailabilityAlert />
          {shippingAdjustNotice ? (
            <Alert severity="info" className="w-[90%] mx-auto my-3">
              {shippingAdjustNotice}
            </Alert>
          ) : null}
          {productsToShow && productsToShow?.length > 0 ? ( //antes dataCart
            groupedProducts.map((group: any) => {
              // Crear una clave única para el grupo
              const groupKey = `${group.storeId || "null"}-${group.providerId}`;
              const techSmartGabineteCount = countTechSmartGabineteUnits(
                group.products,
              );
              const showTechSmartGabineteNotice =
                Number(group.providerId) === TECHSMART_PROVIDER_ID &&
                techSmartGabineteCount > 0;
              const digitalOnly = isDigitalOnlyGroup(group.products);
              const mixedWithLicense =
                !digitalOnly && groupHasDigitalLicense(group.products);

              const groupTotal = group.products.reduce((sum: number, p: any) => sum + (Number(p.price) * (p.quantity || 1)), 0);

              const isHighlighted = highlightedGroupKeys.includes(groupKey);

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
                    {isHighlighted ? (
                      <span
                        className={style.deliveryGroupHighlightBadge}
                        data-cy="delivery-group-focus-badge"
                      >
                        Configurar entrega
                      </span>
                    ) : null}
                  </div>

                  <div className={style.contentTablaOpcionesEntrega}>
                    <div className="grid grid-cols-[1fr_1fr] w-full">
                      <ScrollableGroupProducts products={group.products} />

                      <div className="opcion-de-envio p-3">
                        {digitalOnly ? (
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start">
                              <input
                                type="radio"
                                name={`envio-${groupKey}`}
                                id={`digital-${groupKey}`}
                                value={DIGITAL_SHIPPING_METHOD}
                                style={{ marginRight: "10px", marginTop: "4px" }}
                                checked={
                                  optionEnvio[groupKey] ===
                                  DIGITAL_SHIPPING_METHOD
                                }
                                onChange={(event) =>
                                  handleOnChangeOptionEnvio(event, groupKey)
                                }
                              />
                              <MdEmail size={26} color="#BB3D4B" />
                              <label
                                className="form-check-label"
                                htmlFor={`digital-${groupKey}`}
                              >
                                <span
                                  className="text-[#666666] text-sm mx-2"
                                  style={{ fontWeight: "bold" }}
                                >
                                  Entrega digital
                                </span>
                              </label>
                            </div>
                            <Alert severity="info">
                              Esta compra es de licencia(s) digital(es). No
                              requiere envío físico. Cuando tu pago esté
                              confirmado, el equipo PCInbox enviará la
                              información de activación al correo{" "}
                              <strong>
                                {accountEmailMasked || "tu***@***.com"}
                              </strong>
                              .
                            </Alert>
                          </div>
                        ) : null}

                        {mixedWithLicense ? (
                          <Alert severity="info" className="mb-3">
                            Este grupo incluye licencia(s) digital(es). El
                            hardware se entrega por la opción que elijas abajo;
                            la información de la(s) licencia(s) la enviará el
                            equipo PCInbox por correo cuando el pago esté
                            confirmado.
                          </Alert>
                        ) : null}

                        {!digitalOnly ? (
                        <>
                        <div className="flex">
                          <input
                            type="radio"
                            name={`envio-${groupKey}`}
                            id={`sucursal-${groupKey}`}
                            value="sucursal"
                            style={{
                              marginRight: "10px",
                            }}
                            checked={optionEnvio[groupKey] === "sucursal"}
                            onChange={(event) =>
                              handleOnChangeOptionEnvio(event, groupKey)
                            }
                          />

                          <MdStore size={26} color="gray" />
                          <label
                            className="form-check-label"
                            htmlFor={`sucursal-${groupKey}`}
                          >
                            <span className="text-[#666666] text-sm mx-2">
                              Recoger en sucursal (PCinBOX-LEÓN){" "}
                            </span>
                          </label>
                          <a
                            onClick={() => {
                              showUbicationStore(String("PCinBOX-León"));
                            }}
                            style={{
                              display: "flex",
                              fontSize: "13px",
                              fontWeight: "bold",
                              textDecoration: "underline",
                              alignItems: "center",
                              cursor: "pointer",
                            }}
                          >
                            <MdLocationOn size={22} />
                            Ver Ubicación
                          </a>
                          <hr />
                        </div>

                        {Number(group?.providerId) === 1 &&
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
                          Number(group?.providerId) === 1 ? (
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
                          Number(group.providerId) === 1 && (
                            <div className="flex items-center relative my-4">
                              <input
                                type="radio"
                                name={`envio-${groupKey}`}
                                id={`envio-${groupKey}`}
                                value="envioLeon"
                                checked={optionEnvio[groupKey] === "envioLeon"}
                                onChange={(event) =>
                                  handleOnChangeOptionEnvio(event, groupKey)
                                }
                                onClick={(event) => {
                                  if (optionEnvio[groupKey] === "envioLeon") {
                                    handleOnChangeOptionEnvio(event as any, groupKey);
                                  }
                                }}
                              />

                              <label
                                className="form-check-label"
                                htmlFor={`envio-${groupKey}`}
                              >
                                <div className="w-full flex items-center">
                                  <MdDirectionsCar size={26} />
                                  <span
                                    className="text-[#666666] text-sm mx-2"
                                    style={{ fontWeight: "bold" }}
                                  >
                                    <span style={{ fontWeight: "bold" }}>
                                      |{" "}
                                    </span>
                                    Envío personalizado por parte de PCinBOX
                                  </span>
                                  <span>
                                    {optionEnvio[groupKey] === "envioLeon" &&
                                      costoEnvioProductByZone[groupKey] !==
                                      undefined
                                      ? costoEnvioProductByZone[groupKey] === 0
                                        ? "Envío: Gratis"
                                        : `Envío: (${formatCurrency(Number(costoEnvioProductByZone[groupKey]))})`
                                      : ""}
                                  </span>
                                </div>
                              </label>
                            </div>
                          )}

                        {showTechSmartGabineteNotice && (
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
                                    <div className="flex items-center relative">
                                      <input
                                        type="radio"
                                        style={{
                                          marginRight: "10px",
                                        }}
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
                                          if (optionEnvio[groupKey] === "paqueteexpress") {
                                            handleOnChangeOptionEnvio(event as any, groupKey);
                                          }
                                        }}
                                      />

                                      <label
                                        className="form-check-label"
                                        htmlFor={`envio-pe-${groupKey}`}
                                      >
                                        <div className="w-full flex items-center">
                                          <ImgWithFallback
                                            src="/paqueteexpress.png"
                                            style={{
                                              width: "50px",
                                              height: "50px",
                                              objectFit: "contain",
                                              filter: "grayscale(100%)",
                                            }}
                                            loading="lazy"
                                          />
                                          <span
                                            className="text-[#666666] text-sm mx-2"
                                            style={{ fontWeight: "bold" }}
                                          >
                                            <span
                                              style={{ fontWeight: "bold" }}
                                            >
                                              |
                                            </span>{" "}
                                            Paquete Express
                                          </span>

                                          <span>
                                            {formatCurrency(peShippingCost)}
                                          </span>
                                        </div>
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
                                      <Alert
                                        severity="info"
                                        className="flex justify-center relative"
                                      >
                                        <div className="flex items-center mx-2 absolute top-2 right-2">
                                          <span className="font-bold text-black">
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
                                        <div className="flex relative flex-col">
                                          <span className="font-bold text-black text-center">
                                            ¿Deseas seguro de envío?
                                          </span>

                                          <div className="flex justify-center">
                                            <div className="flex items-center relative">
                                              <input
                                                type="radio"
                                                style={{
                                                  marginRight: "5px",
                                                }}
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
                                              <label
                                                htmlFor={`seguro-si-${groupKey}`}
                                              >
                                                SI
                                              </label>
                                            </div>
                                            <span
                                              style={{
                                                marginLeft: "5px",
                                                display: "inline-block",
                                                marginRight: "5px",
                                                color: "black",
                                                fontWeight: "bold",
                                              }}
                                            >
                                              |
                                            </span>

                                            <div className="flex items-center relative">
                                              <input
                                                type="radio"
                                                style={{
                                                  marginRight: "5px",
                                                }}
                                                name={`seguro-${groupKey}`}
                                                id={`seguro-no-${groupKey}`}
                                                value="no"
                                                checked={
                                                  seguroEnvio[groupKey]
                                                    ?.required === "no"
                                                }
                                                onChange={(event) => {
                                                  //const { value } = event.target;

                                                  handleOnChangeSeguroEnvio(
                                                    event,
                                                    groupKey,
                                                  );
                                                  // handleWriteStorageProgressPay2({
                                                  //   seguroEnvio: {
                                                  //     ...seguroEnvio,
                                                  //     [groupKey]: 0,
                                                  //   },
                                                  // });
                                                }}
                                              />
                                              <label
                                                htmlFor={`seguro-no-${groupKey}`}
                                              >
                                                NO
                                              </label>
                                            </div>
                                          </div>
                                        </div>
                                      </Alert>
                                    )}
                                  {estafetaAvailable && (
                                    <>
                                      <div className="flex items-center relative ">
                                        <input
                                          type="radio"
                                          style={{
                                            marginRight: "10px",
                                          }}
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
                                            if (optionEnvio[groupKey] === "estafeta") {
                                              handleOnChangeOptionEnvio(event as any, groupKey);
                                            }
                                          }}
                                        />

                                        <label
                                          className="form-check-label"
                                          htmlFor={`envio-e-${groupKey}`}
                                        >
                                          <div className="w-full flex items-center">
                                            <ImgWithFallback
                                              src="/estafeta.png"
                                              style={{
                                                width: "50px",
                                                height: "50px",
                                                objectFit: "contain",
                                                filter: "grayscale(100%)",
                                              }}
                                              loading="lazy"
                                            />

                                            <span
                                              className="text-[#666666] text-sm mx-2"
                                              style={{ fontWeight: "bold" }}
                                            >
                                              <span
                                                style={{ fontWeight: "bold" }}
                                              >
                                                |
                                              </span>{" "}
                                              Estafeta
                                            </span>

                                            <span>
                                              {formatCurrency(
                                                calculateCarrierShippingForGroup(
                                                  group.products,
                                                  "estafeta",
                                                ),
                                              )}
                                            </span>
                                          </div>
                                        </label>
                                      </div>

                                      {optionEnvio[groupKey] ===
                                        "estafeta" && (
                                          <Alert
                                            severity="info"
                                            className="flex justify-center relative"
                                          >
                                            <div className="flex items-center mx-2 absolute top-2 right-2">
                                              <span className="font-bold text-black">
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
                                            <div className="flex relative flex-col">
                                              <span className="font-bold text-black text-center">
                                                ¿Deseas seguro de envío?
                                              </span>

                                              <div className="flex justify-center">
                                                <div className="flex items-center relative">
                                                  <input
                                                    type="radio"
                                                    style={{
                                                      marginRight: "5px",
                                                    }}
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
                                                  <label
                                                    htmlFor={`seguro-si-${groupKey}`}
                                                  >
                                                    SI
                                                  </label>
                                                </div>
                                                <span
                                                  style={{
                                                    marginLeft: "5px",
                                                    display: "inline-block",
                                                    marginRight: "5px",
                                                    color: "black",
                                                    fontWeight: "bold",
                                                  }}
                                                >
                                                  |
                                                </span>

                                                <div className="flex items-center relative">
                                                  <input
                                                    type="radio"
                                                    style={{
                                                      marginRight: "5px",
                                                    }}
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
                                                  <label
                                                    htmlFor={`seguro-no-${groupKey}`}
                                                  >
                                                    NO
                                                  </label>
                                                </div>
                                              </div>
                                            </div>
                                          </Alert>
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
                      onClick={() => {
                        handleFormRegisterAddress();
                      }}
                      className="border py-2 px-5 text-black rounded"
                    >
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
                            className="bg-red-50 rounded-lg border border-red-200 p-3 relative"
                            key={`${groupKey}-${selectedAddress?.idAddress}`}
                          >
                            <button
                              className="absolute right-3 top-3"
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
                              <MdClose size={30} />
                            </button>

                            <span className="font-bold text-black text-[18px] block my-3">
                              Seleccionaste el domicilio:
                            </span>

                            <div className="flex items-start gap-2">
                              <CheckCircle
                                size={18}
                                className="text-[#BB3D4B] flex-shrink-0 mt-0.5"
                              />
                              <div className="text-sm">
                                <p className="font-semibold text-gray-800">
                                  {selectedAddress.street} #
                                  {selectedAddress.noExt}
                                  {selectedAddress.noInt &&
                                    ` Int. ${selectedAddress.noInt}`}
                                </p>
                                <p className="text-gray-600 text-xs mt-1">
                                  {selectedAddress.cologne},{" "}
                                  {selectedAddress.city} • CP{" "}
                                  {selectedAddress.postalCode}
                                </p>
                              </div>
                            </div>
                            <div className="flex my-2 justify-start p-2">
                              <a
                                role="button"
                                style={{
                                  display: "inline-block",
                                  marginLeft: "10px",
                                  color: "#606060",
                                  fontWeight: "bold",
                                  textDecoration: "none",
                                }}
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
                                style={{
                                  display: "inline-block",
                                  marginLeft: "10px",
                                  color: "#0056b3",
                                  fontWeight: "bold",
                                  textDecoration: "none",
                                }}
                                onClick={() =>
                                  handleChangeAddress(groupKey)
                                }
                              >
                                Cambiar a otro domicilio
                              </a>

                              <a
                                role="button"
                                style={{
                                  display: "inline-block",
                                  marginLeft: "10px",
                                  color: "#BB3D4B",
                                  fontWeight: "bold",
                                  textDecoration: "none",
                                }}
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
            <Alert severity="info">No hay datos para mostrar</Alert>
          )}
          {productsToShow && productsToShow?.length > 0 ? ( //Antes dataCart
            <div className={`w-full flex flex-col sm:flex-row justify-end items-center gap-3 sm:gap-5 ${stickyActionsClassName}`}>
              <button
                onClick={() => onRouterLink("/confirma-productos")}
                className="border py-2 px-5 text-black rounded w-full sm:w-auto text-center"
                data-cy="checkout-back"
              >
                Atrás
              </button>
              <button
                className="bg-[#B92B3D] py-2 px-5 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto text-center"
                data-cy="checkout-delivery-continue"
                disabled={!canPay}
                onClick={async () => {
                  if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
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
                    return;
                  }

                  // ✅ SOLUCIÓN: Verificar que CADA grupo ACTUAL tenga opción seleccionada
                  // No importa si hay opciones "sobrantes" de grupos eliminados
                  const missingOptionsGroups: string[] = [];

                  const allOptionsSelected = groupedProducts.every(
                    (group: any) => {
                      const groupKey = `${group.storeId || "null"}-${group.providerId}`;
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
                    const groupKey = `${group.storeId || "null"}-${group.providerId}`;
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
                    const groupKey = `${group.storeId || "null"}-${group.providerId}`;
                    const shippingMethod = optionEnvio[groupKey];
                    const addressId = addressByStore[groupKey];

                    if (
                      shippingMethod === "paqueteexpress" ||
                      shippingMethod === "estafeta" ||
                      shippingMethod === "envioLeon"
                    ) {
                      const isValidAddress = dataUserAddress && dataUserAddress.some((addr: any) => addr.idAddress === addressId);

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


                  const deliveryGroups: Record<string, any> = {};

                  groupedProducts.forEach((group: any) => {
                    const groupKey = `${group.storeId || "null"}-${group.providerId}`;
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
                }}
              // onClick={() => {
              //   if (!hasToken) {
              //     setDataModal({
              //       isOpen: true,
              //       message:
              //         "Tu sesión expiró, debes iniciar sesión nuevamente.",
              //       title: "Sesión expirada",

              //       onClose: () => {
              //         setDataModal((prev) => ({
              //           ...prev,
              //           isOpen: false,
              //         }));
              //       },

              //       onConfirm: async () => {
              //         setDataModal((prev) => ({
              //           ...prev,
              //           isOpen: false,
              //         }));
              //       },

              //       type: "info",
              //     });
              //     return;
              //   }
              //   console.log(groupedProducts);
              //   console.log(Object.entries(optionEnvio));
              //   console.log(productsToShow);
              //   if (
              //     groupedProducts.length !==
              //     Object.entries(optionEnvio).length
              //   ) {
              //     setDataModal({
              //       isOpen: true,
              //       type: "error",
              //       message: "Seleccione los metodos de entrega faltantes",
              //       title: "Error",
              //       onClose: () => {
              //         setDataModal((prev) => ({ ...prev, isOpen: false }));
              //       },
              //       onConfirm: () => {
              //         setDataModal((prev) => ({ ...prev, isOpen: false }));
              //       },
              //     });
              //     return;
              //   }
              //   for (const [key, shippingMethod] of Object.entries(
              //     optionEnvio,
              //   )) {
              //     if (shippingMethod === "") {
              //       setDataModal({
              //         isOpen: true,
              //         type: "error",
              //         message: "Seleccione los metodos de entrega faltantes",
              //         title: "Error",
              //         onClose: () => {
              //           setDataModal((prev) => ({ ...prev, isOpen: false }));
              //         },
              //         onConfirm: () => {
              //           setDataModal((prev) => ({ ...prev, isOpen: false }));
              //         },
              //       });
              //       return;
              //     } else {
              //       if (
              //         shippingMethod === "paqueteexpress" ||
              //         shippingMethod === "estafeta"
              //       ) {
              //         const seguro = seguroEnvio[key];

              //         if (!seguro) {
              //           setDataModal({
              //             isOpen: true,
              //             type: "error",
              //             message:
              //               "Seleccione si desea agregar seguro o no a su envío de " +
              //               shippingMethod,
              //             title: "Error",
              //             onClose: () => {
              //               setDataModal((prev) => ({
              //                 ...prev,
              //                 isOpen: false,
              //               }));
              //             },
              //             onConfirm: () => {
              //               setDataModal((prev) => ({
              //                 ...prev,
              //                 isOpen: false,
              //               }));
              //             },
              //           });

              //           return; // Esto ahora sí detiene la ejecución de la función externa
              //         }
              //       }
              //     }
              //   }

              //   // Aquí puedes poner código que solo se ejecute si todos los seguros están correctos

              //   let dataPurchase: any = {};

              //   Object.entries(optionEnvio).forEach(
              //     ([key, shippingMethod]) => {
              //       const seguro = seguroEnvio[key];

              //       const theAddressByStore = addressByStore[key];
              //       const theCostoEnvioProductByZone =
              //         costoEnvioProductByZone[key];

              //       dataPurchase[key] = {
              //         shipping_method: shippingMethod,
              //         costoSeguroEnvio: seguro ? seguro.costo : null,
              //         idAddress: theAddressByStore || null,
              //         costoEnvioProductByZone:
              //           shippingMethod == "estafeta"
              //             ? 178.0
              //             : theCostoEnvioProductByZone || null,
              //       };
              //     },
              //   );

              //   handleWriteStorageProgressPay2({
              //     dataPurchase,
              //   });

              //   localStorage.setItem(
              //     "checkout_step",
              //     String(CheckoutStep.FORMA_DE_PAGO),
              //   );

              //   onRouterLink("/forma-de-pago");
              // }}
              >
                Continuar
              </button>
            </div>
          ) : (
            ""
          )}
          {/* Elemento fantasma al final para detectar cuando el scroll llega al final */}
          <div ref={bottomSentinelRef} style={{ height: "1px", width: "100%" }} />
        </>
      ) : (
        <Alert severity="info">No hay datos para mostrar</Alert>
      )}
    </section>
  );
};

export default OpcionesEntrega;
