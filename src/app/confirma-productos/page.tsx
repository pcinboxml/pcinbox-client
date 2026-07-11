"use client";

import { MdAutorenew } from "react-icons/md";
import Table from "../components/table/Table";
import TimelineComponent from "../components/timeline/TimelineComponent";
import useConfirmaProductos from "./useConfirmaProductos";
import useService from "../services/useService";
import { Alert } from "@mui/material";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import useStorage from "../services/useStorage";
import DeliveryReconfigAlert from "../components/checkout/DeliveryReconfigAlert";
import CheckoutAvailabilityAlert from "../components/checkout/CheckoutAvailabilityAlert";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import useCheckoutAvailability from "../hooks/useCheckoutAvailability";
import style from "./confirma-productos.module.css";
import { useEffect, useMemo } from "react";
import { useTheContext } from "../services/globalContext";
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
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";

const ConfirmaProducts = () => {
  const { buyNowProduct, setDataModal, hasToken } = useTheContext();
  const { formatCurrency, onRouterLink, productsToShow } = useService();
  const { checkoutMode } = useStorage();
  const { saveDraft } = useCheckoutDraft();

  const {
    columns,
    rowsConfirmProducts,
    loadingClearCar,
    loadingCotizacion,
    isBuyNowFlow,
    handleGenerateCotizacion,
    handleShowModalVaciarCarrito,
  } = useConfirmaProductos();

  const { needsWarning, goToDeliveryOptions } = useDeliveryReconfiguration();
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

  const handleNextStep = () => {
    if (!productsToShow?.length) return;

    if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
      return;
    }

    const techSmartBranchError = validateTechSmartCartBranches(productsToShow);
    if (techSmartBranchError) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Sucursal no disponible",
        message: techSmartBranchError,
        showActions: true,
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }

    if (needsWarning) {
      setDataModal({
        isOpen: true,
        type: "info",
        title: "Configura tu entrega",
        message:
          "Tu carrito incluye productos de otro proveedor o sucursal. Debes configurar la opción de entrega antes de continuar.",
        showActions: true,
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          goToDeliveryOptions();
        },
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

    const previousSnapshot = readCheckoutSnapshot();
    const currentSnapshot = toCheckoutSnapshot(productsToShow);
    const { needsDeliveryWarning, cartChanged } = evaluateCheckoutProceed(
      previousSnapshot,
      productsToShow,
    );

    const goToDelivery = () => {
      writeCheckoutSnapshot(currentSnapshot);
      setCheckoutStep(CheckoutStep.OPCIONES_ENTREGA);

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

      onRouterLink("/opciones-entrega");
    };

    if (needsDeliveryWarning && cartChanged) {
      setDataModal({
        isOpen: true,
        type: "info",
        title: "Configura tu entrega",
        message:
          "Tu carrito incluye productos de otra sucursal o proveedor. Debes configurar la opción de entrega antes de continuar.",
        showActions: true,
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          goToDelivery();
        },
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

    if (cartChanged) {
      writeCheckoutSnapshot(currentSnapshot);
    }

    goToDelivery();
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
      {productsToShow && productsToShow.length > 0 ? (
        <>
          <TimelineComponent activeStep={0} />

          <DeliveryReconfigAlert />
          <CheckoutAvailabilityAlert />

          <div className="container-tabla w-[90%] mx-auto my-3">
            <div className="header-container-tabla w-full p-2 bg-[#666666] rounded-t-lg">
              <ImgWithFallback
                src="/logo_blanco_pcinbox.png"
                width={70}
                height={70}
                style={{ objectFit: "contain", marginLeft: "10px" }}
                loading="lazy"
              />
            </div>

            <div className="content-tabla-confirma-productos">
              <Table
                rowsDataGrid={rowsConfirmProducts}
                columnsDataGrid={columns}
              />
            </div>

            {/* SUBTOTAL */}
            <div className="w-full flex justify-end items-center gap-3 py-2">
              <div className="grid grid-cols-[1fr_2fr_1fr]">
                <ImgWithFallback
                  src="compra_segura_gris.png"
                  width="150"
                  height="100"
                  style={{ objectFit: "contain" }}
                />
                <span className="text-end font-bold text-[#666666]">
                  Sub total:
                </span>
                <span className="mx-1">{formatCurrency(subTotal)}</span>
              </div>
            </div>

            {/* BOTONES */}
            <div
              className={`w-full flex justify-end items-center gap-5 mt-4 ${style.containerButtonsActions}`}
            >
              <button
                className="border py-2 px-3 rounded"
                onClick={handleShowModalVaciarCarrito}
                disabled={loadingClearCar}
                data-cy="checkout-empty-cart"
              >
                {loadingClearCar ? (
                  <MdAutorenew className="m-auto animate-spin" />
                ) : isBuyNowFlow ? (
                  "Cancelar compra"
                ) : (
                  "Vaciar carrito"
                )}
              </button>

              <button
                disabled={loadingCotizacion}
                onClick={() => handleGenerateCotizacion(productsToShow)}
                className="bg-[#666666] py-2 px-4 text-white rounded"
              >
                {loadingCotizacion ? (
                  <MdAutorenew className="m-auto animate-spin" />
                ) : (
                  "Generar cotización"
                )}
              </button>

              <button
                onClick={handleNextStep}
                disabled={!canPay}
                className="bg-[#B92B3D] py-2 px-5 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
                data-cy="checkout-next-step"
              >
                Siguiente paso
              </button>
            </div>
          </div>
        </>
      ) : (
        <Alert severity="info">Sin contenido disponible</Alert>
      )}
    </section>
  );
};

export default ConfirmaProducts;
