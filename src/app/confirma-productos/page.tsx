"use client";

import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import TimelineComponent from "../components/timeline/TimelineComponent";
import useConfirmaProductos, {
  AssemblyPasswordInput,
} from "./useConfirmaProductos";
import useService from "../services/useService";
import EmptyState from "../components/emptyState/EmptyState";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import useStorage from "../services/useStorage";
import DeliveryReconfigAlert from "../components/checkout/DeliveryReconfigAlert";
import CheckoutAvailabilityAlert from "../components/checkout/CheckoutAvailabilityAlert";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import useCheckoutAvailability from "../hooks/useCheckoutAvailability";
import style from "./confirma-productos.module.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTheContext } from "../services/globalContext";
import { useStickyCheckoutActions } from "../hooks/useStickyCheckoutActions";
import {
  getCheckoutStep,
  readCheckoutSnapshot,
  setCheckoutStep,
  writeCheckoutSnapshot,
} from "../utils/checkoutStorage";
import {
  evaluateCheckoutProceed,
  toCheckoutSnapshot,
} from "../utils/checkoutValidation";
import { validateTechSmartCartBranches } from "../utils/checkoutProviders";
import { resolveProductMaxStock } from "../utils/cartLineHelpers";
import { blockCheckoutIfUnavailable } from "../utils/checkoutAvailability.utils";
import { openDeliveryReconfigModal } from "../utils/deliveryReconfigModal";
import { openActionErrorModal } from "../utils/actionErrorModal";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import ConfirmaProductCards from "./ConfirmaProductCards";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import { MdAutorenew, MdSchedule } from "react-icons/md";
import ClientPortal from "../components/UI/ClientPortal/ClientPortal";
import CheckoutFlowSkeleton from "../components/skeleton/CheckoutFlowSkeleton";
import { usePrefetchRoute } from "../hooks/usePrefetchRoute";
import useCheckoutContentReady from "../hooks/useCheckoutContentReady";
import { readBuilderAssembly } from "../arma-tu-pc-gamer/builderAssembly";

const ConfirmaProducts = () => {
  const { buyNowProduct, setDataModal, hasToken, dataCart } = useTheContext();
  const checkoutContentReady = useCheckoutContentReady();
  const { formatCurrency, onRouterLink, productsToShow, startRouteLoader, cancelRouteLoader } = useService();
  const { checkoutMode } = useStorage();
  const { saveDraft, savingDraft } = useCheckoutDraft();
  const { bottomSentinelRef, stickyActionsClassName, isAtNaturalPosition } =
    useStickyCheckoutActions();
  const continuingRef = useRef(false);
  const actionsBarRef = useRef<HTMLDivElement | null>(null);
  const [continuing, setContinuing] = useState(false);
  const [withAssembly, setWithAssembly] = useState(false);
  const [actionsBarHeight, setActionsBarHeight] = useState(0);

  usePrefetchRoute("/opciones-entrega");

  useEffect(() => {
    setWithAssembly(readBuilderAssembly());
  }, []);

  const {
    rowsConfirmProducts,
    setRowsConfirmProducts,
    loadingClearCar,
    loadingCotizacion,
    loadingRemoveProduct,
    removingProductKey,
    changingSucursal,
    beginChangingSucursal,
    endChangingSucursal,
    isBuyNowFlow,
    handleGenerateCotizacion,
    handleShowModalVaciarCarrito,
    handleRemoveProduct,
    updateBuyNowStore,
    refreshCartFromServer,
    changeCartLineQuantity,
    changeCartBranch,
    requestPost,
    showAssemblyPasswordField,
    assemblyPasswordError,
  } = useConfirmaProductos();

  useEffect(() => {
    const el = actionsBarRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const syncHeight = () => {
      setActionsBarHeight(el.getBoundingClientRect().height);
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
    showAssemblyPasswordField,
    continuing,
    savingDraft,
    loadingCotizacion,
    loadingClearCar,
  ]);

  useBeforeUnloadGuard(
    continuing ||
      savingDraft ||
      loadingClearCar ||
      loadingCotizacion ||
      loadingRemoveProduct ||
      changingSucursal,
  );

  const {
    needsWarning,
    unconfiguredKeys,
    invalidShippingKeys,
    warningMessage,
  } = useDeliveryReconfiguration();
  const { canPay } = useCheckoutAvailability();

  useCheckoutGuard(CheckoutStep.CONFIRMAR_PRODUCTOS);

  // Snapshot inicial al entrar al paso
  useEffect(() => {
    if (!productsToShow?.length) return;

    const step = getCheckoutStep();

    if (step !== CheckoutStep.CONFIRMAR_PRODUCTOS && step !== null) return;

    const existing = readCheckoutSnapshot();

    if (existing.length) return;

    writeCheckoutSnapshot(toCheckoutSnapshot(productsToShow));
  }, [productsToShow]);

  const handleNextStep = async () => {
    if (continuingRef.current || continuing || savingDraft || changingSucursal) return;
    if (!productsToShow?.length) return;

    if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
      return;
    }

    const techSmartBranchError = validateTechSmartCartBranches(productsToShow);
    if (techSmartBranchError) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Bodega no disponible",
        message: techSmartBranchError,
        showActions: true,
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }

    const previousSnapshot = readCheckoutSnapshot();
    const currentSnapshot = toCheckoutSnapshot(productsToShow);
    const { needsDeliveryWarning, cartChanged } = evaluateCheckoutProceed(
      previousSnapshot,
      productsToShow,
    );

    const goToDelivery = async () => {
      if (continuingRef.current) return;
      continuingRef.current = true;
      setContinuing(true);
      startRouteLoader();
      try {
        writeCheckoutSnapshot(currentSnapshot);
        setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);

        onRouterLink("/opciones-entrega");

        if (hasToken) {
          void saveDraft({
            checkoutMode: checkoutMode as "cart" | "buy_now",
            checkoutStep: CheckoutStep.OPCIONES_ENTREGA,
            buyNow:
              checkoutMode === "buy_now" && buyNowProduct
                ? {
                    idProduct: buyNowProduct.idProduct,
                    quantity: Number(buyNowProduct.quantity),
                    storeId: buyNowProduct.storeId ?? null,
                  }
                : null,
          });
        }
      } catch {
        continuingRef.current = false;
        setContinuing(false);
        cancelRouteLoader();
        openActionErrorModal(setDataModal, {
          title: "No se pudo continuar",
          message:
            "No pudimos avanzar al siguiente paso. Revisa tu conexión e intenta de nuevo.",
        });
      }
    };

    const pendingGroupKeys = Array.from(
      new Set([...unconfiguredKeys, ...invalidShippingKeys].map(String)),
    );

    if (needsWarning) {
      openDeliveryReconfigModal({
        setDataModal,
        title: "Configura tu entrega",
        message: warningMessage,
        pendingGroupKeys,
        onGoToDeliveryOptions: () => {
          void goToDelivery();
        },
      });
      return;
    }

    if (needsDeliveryWarning && cartChanged) {
      openDeliveryReconfigModal({
        setDataModal,
        title: "Configura tu entrega",
        message:
          "Tu carrito incluye productos de otra bodega o proveedor. Debes configurar la opción de entrega antes de continuar.",
        pendingGroupKeys,
        onGoToDeliveryOptions: () => {
          void goToDelivery();
        },
      });
      return;
    }

    if (cartChanged) {
      writeCheckoutSnapshot(currentSnapshot);
    }

    await goToDelivery();
  };

  // -------------------------------
  // -------------------------------
  const subTotal = useMemo(() => {
    if (!productsToShow) return 0;

    const total = productsToShow
      .filter((item) => resolveProductMaxStock(item) > 0)
      .map((item) => Number(item.price) * item.quantity)
      .reduce((sum, current) => sum + current, 0);

    return Math.round((total + Number.EPSILON) * 100) / 100;
  }, [productsToShow]);

  // -------------------------------
  // UI
  // -------------------------------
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
          <aside className={style.deliveryLegend} aria-label="Tiempos de entrega">
            <span className={style.deliveryLegendIcon} aria-hidden>
              <MdSchedule size={22} />
            </span>
            <p className={style.deliveryLegendText}>
              En bodegas de{" "}
              <strong>PCinBOX-SFD</strong>, <strong>PCinBOX-GDL</strong> y{" "}
              <strong>PCinBOX-CDMX</strong> el tiempo de entrega es de{" "}
              <strong>2 a 3 días hábiles</strong> a partir de que se ha
              confirmado la compra.
            </p>
          </aside>

          <TimelineComponent activeStep={0} />

          <DeliveryReconfigAlert />
          <CheckoutAvailabilityAlert />
          {withAssembly ? (
            <p className="mx-auto my-3 w-[90%] rounded-lg border border-[#1e8e3e] bg-[#e6f4ea] px-4 py-3 text-sm font-semibold text-[#1e8e3e]">
              Esta compra incluye el servicio de ensamble. Las piezas se cobran
              en el checkout y la cotización lo marca como servicio adicional.
            </p>
          ) : null}

          <div className="container-tabla w-[90%] mx-auto my-3">
            <div className="content-tabla-confirma-productos">
              <ConfirmaProductCards
                rows={rowsConfirmProducts}
                productsToShow={productsToShow}
                formatCurrency={formatCurrency}
                loadingRemoveProduct={loadingRemoveProduct}
                removingProductKey={removingProductKey}
                handleRemoveProduct={handleRemoveProduct}
                setRowsConfirmProducts={setRowsConfirmProducts}
                isBuyNowFlow={isBuyNowFlow}
                updateBuyNowStore={updateBuyNowStore}
                changeCartLineQuantity={changeCartLineQuantity}
                changeCartBranch={changeCartBranch}
                changingSucursal={changingSucursal}
                beginChangingSucursal={beginChangingSucursal}
                endChangingSucursal={endChangingSucursal}
              />
            </div>

            {/* SUBTOTAL */}
            <div
              className={`w-full flex flex-col sm:flex-row justify-between items-center gap-3 py-2 mt-4 ${style.subtotalBar}`}
            >
              <div className="text-[#666666] dark:text-zinc-300 font-bold text-lg">
                {/* Total de productos: {productsToShow.reduce((sum, item) => sum + (item.quantity || 1), 0)} productos */}
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
                <div
                  className={`flex flex-col sm:flex-row items-center gap-3 ${style.compraSeguraRow}`}
                >
                  <ImgWithFallback
                    src="compra_segura_gris.png"
                    width="150"
                    height="100"
                    style={{ objectFit: "contain" }}
                  />
                  {showAssemblyPasswordField ? (
                    <AssemblyPasswordInput error={assemblyPasswordError} />
                  ) : null}
                </div>
                <div className="flex items-center gap-2 border-t sm:border-t-0 border-[#ececec] pt-2 sm:pt-0">
                  <span className="font-bold text-[#666666] dark:text-zinc-300 text-lg">
                    Sub total:
                  </span>
                  <span className="font-bold text-[var(--app-brand)] text-xl">
                    {formatCurrency(subTotal)}
                  </span>
                </div>
              </div>
            </div>

          </div>

          <div className={style.checkoutActionsWrap}>
            <div
              className={style.actionsSpacer}
              style={
                actionsBarHeight > 0 ? { height: actionsBarHeight } : undefined
              }
              aria-hidden
            />
            <div
              ref={actionsBarRef}
              className={`flex flex-col items-stretch gap-3 lg:flex-row lg:justify-end ${style.containerButtonsActions} ${stickyActionsClassName} ${
                !isAtNaturalPosition ? style.containerButtonsActionsFloating : ""
              }`}
            >
              <div className={style.actionsSecondaryRow}>
                <button
                  type="button"
                  className={`${style.actionBtn} ${style.actionBtnDanger}`}
                  onClick={handleShowModalVaciarCarrito}
                  disabled={loadingClearCar || changingSucursal}
                  data-cy="checkout-empty-cart"
                >
                  <LoadingButtonContent loading={loadingClearCar}>
                    {isBuyNowFlow ? "Cancelar compra" : "Vaciar carrito"}
                  </LoadingButtonContent>
                </button>

                <button
                  type="button"
                  disabled={loadingCotizacion || changingSucursal}
                  onClick={() => handleGenerateCotizacion(productsToShow)}
                  className={`${style.actionBtn} ${style.actionBtnMuted}`}
                  data-cy="checkout-generate-quote"
                  aria-busy={loadingCotizacion}
                >
                  <LoadingButtonContent loading={loadingCotizacion}>
                    Generar cotización
                  </LoadingButtonContent>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  void handleNextStep();
                }}
                disabled={!canPay || continuing || savingDraft || changingSucursal}
                className={`${style.actionBtn} ${style.actionBtnPrimary}`}
                data-cy="checkout-next-step"
                aria-busy={continuing || savingDraft}
              >
                <LoadingButtonContent loading={continuing || savingDraft}>
                  Siguiente paso
                </LoadingButtonContent>
              </button>
            </div>
          </div>
          <div
            ref={bottomSentinelRef}
            style={{ height: "1px", width: "100%" }}
          />
        </>
      ) : !checkoutContentReady || dataCart?.length || buyNowProduct ? (
        <CheckoutFlowSkeleton activeStep={0} />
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

export default ConfirmaProducts;
