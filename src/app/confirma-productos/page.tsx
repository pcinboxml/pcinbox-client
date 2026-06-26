"use client";

import { MdAutorenew } from "react-icons/md";
import Table from "../components/table/Table";
import TimelineComponent from "../components/timeline/TimelineComponent";
import useConfirmaProductos from "./useConfirmaProductos";
import useService from "../services/useService";
import { Alert } from "@mui/material";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import style from "./confirma-productos.module.css";
import { useEffect, useState } from "react";
import { useTheContext } from "../services/globalContext";
import { validateTechSmartCartBranches } from "../utils/checkoutProviders";
import CheckoutSummarySkeleton from "../components/skeleton/CheckoutSummarySkeleton";

const ConfirmaProducts = () => {
  const [runCheckoutSync, setRunCheckoutSync] = useState(false);

  const { dataCart, buyNowProduct, setDataModal } = useTheContext();
  const { formatCurrency, onRouterLink, productsToShow, totalPrice } = useService();

  useCheckoutGuard(CheckoutStep.CONFIRMAR_PRODUCTOS);

  const {
    columns,
    rowsConfirmProducts,
    loadingClearCar,
    loadingCotizacion,
    handleGenerateCotizacion,
    handleShowModalVaciarCarrito,
  } = useConfirmaProductos();

  // -------------------------------
  // MODE (cart / buy_now)
  // -------------------------------
  useEffect(() => {
    if (typeof window === "undefined") return;

    const mode = localStorage.getItem("checkout_mode");

    if (!mode) {
      if (buyNowProduct === null && dataCart?.length > 0) {
        localStorage.setItem("checkout_mode", "cart");
      } else if (buyNowProduct !== null && dataCart?.length === 0) {
        localStorage.setItem("checkout_mode", "buy_now");
      } else if (buyNowProduct === null && dataCart.length === 0) {
        localStorage.removeItem("checkout_mode");
      }
    }
  }, [dataCart, buyNowProduct]);

  // -------------------------------
  // MANUAL SYNC (vaciar / cambios)
  // -------------------------------
  useEffect(() => {
    if (!runCheckoutSync) return;

    const snapshot = productsToShow?.map((p) => ({
      id: p.idProduct,
      quantity: p.quantity,
      storeId: p.storeId ?? null,
      providerId: p.providerId ?? null,
    }));

    if (buyNowProduct != null && dataCart?.length === 0) {
      localStorage.setItem("checkout_mode", "buy_now");
    }

    if (dataCart?.length > 0 && buyNowProduct === null) {
      localStorage.setItem("checkout_mode", "cart");
    }

    if (buyNowProduct === null && dataCart.length === 0) {
      localStorage.removeItem("checkout_mode");
      localStorage.removeItem("checkout_products_snapshot");
    }

    if (snapshot) {
      localStorage.setItem(
        "checkout_products_snapshot",
        JSON.stringify(snapshot),
      );
    }

    setRunCheckoutSync(false);
  }, [runCheckoutSync, buyNowProduct, dataCart, productsToShow]);

  // -------------------------------
  // SNAPSHOT INITIAL ONLY
  // -------------------------------
  useEffect(() => {
    if (!productsToShow?.length) return;

    const step = Number(localStorage.getItem("checkout_step"));

    if (step !== CheckoutStep.CONFIRMAR_PRODUCTOS) return;

    const existing = localStorage.getItem("checkout_products_snapshot");

    if (existing) { return };

    const snapshot = productsToShow.map((p) => ({
      id: p.idProduct,
      quantity: p.quantity,
      storeId: p.storeId ?? null,
      providerId: p.providerId ?? null,
    }));

    localStorage.setItem(
      "checkout_products_snapshot",
      JSON.stringify(snapshot),
    );
  }, [productsToShow]);

  // Subtotal provisto por el backend (carrito o buy-now eligibility).
  const subTotal = totalPrice;

  // -------------------------------
  // UI
  // -------------------------------
  return (
    <section>
      {productsToShow && productsToShow.length > 0 ? (
        <>
          <TimelineComponent activeStep={0} />

          <div className="container-tabla checkout-panel my-3">
            <div className="header-container-tabla w-full p-2 bg-[#666666] rounded-t-lg">
              <img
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
                <img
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

            {loadingCotizacion ? <CheckoutSummarySkeleton compact /> : null}

            {/* BOTONES */}
            <div
              className={`w-full flex justify-end items-center gap-5 mt-4 checkout-summary-actions ${style.containerButtonsActions}`}
            >
              <button
                className="border py-2 px-3 rounded"
                onClick={() => {
                  handleShowModalVaciarCarrito();
                  setRunCheckoutSync(false);
                }}
                disabled={loadingClearCar}
              >
                {loadingClearCar ? (
                  <MdAutorenew className="m-auto animate-spin" />
                ) : (
                  "Vaciar carrito"
                )}
              </button>

              <button
                disabled={loadingCotizacion}
                onClick={() =>
                  handleGenerateCotizacion(
                    buyNowProduct === null && dataCart?.length > 0
                      ? dataCart
                      : buyNowProduct !== null && dataCart?.length === 0
                        ? buyNowProduct
                        : null,
                  )
                }
                className="bg-[#666666] py-2 px-4 text-white rounded"
              >
                {loadingCotizacion ? (
                  <MdAutorenew className="m-auto animate-spin" />
                ) : (
                  "Generar cotización"
                )}
              </button>

              <button
                onClick={() => {
                  const branchError = validateTechSmartCartBranches(productsToShow);
                  if (branchError) {
                    setDataModal({
                      isOpen: true,
                      title: "Sucursal no disponible",
                      message: branchError,
                      type: "warning",
                      showActions: true,
                      onClose: () =>
                        setDataModal((prev) => ({ ...prev, isOpen: false })),
                      onConfirm: () =>
                        setDataModal((prev) => ({ ...prev, isOpen: false })),
                    });
                    return;
                  }

                  localStorage.setItem(
                    "checkout_step",
                    String(CheckoutStep.OPCIONES_ENTREGA),
                  );

                  onRouterLink("/opciones-entrega");
                }}
                className="checkout-btn checkout-btn--primary"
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
