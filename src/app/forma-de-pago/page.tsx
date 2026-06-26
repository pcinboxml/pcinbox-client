"use client";

import TimelineComponent from "../components/timeline/TimelineComponent";
import useFormaDePago from "./useFormaDePago";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { useEffect } from "react";
import useStorage from "../services/useStorage";
import { Alert } from "@mui/material";
import {
  CheckoutStep,
  checkoutRoutes,
} from "../components/timeline/checkoutSteps";
import { useCheckoutGuard } from "../hooks/useCheckoutGuard";
import useCheckoutDeliveryValidation from "../hooks/useCheckoutDeliveryValidation";
import { isAllSucursalDelivery } from "../utils/checkoutPurchase";
import style from "./forma-de-pago.module.css";
import { openSessionExpiredModal } from "../utils/sessionExpiredModal";

const FormaDePago = () => {
  useCheckoutGuard(CheckoutStep.FORMA_DE_PAGO);

  const {
    optionsPago,
    idMethodPay,
    handleSelectOptionPay,
    handleSelectOptionPayById,
    getValuesStorage2,
  } = useFormaDePago();

  const { setDataModal, hasToken } = useTheContext();
  const { onRouterLink, productsToShow } = useService();

  const { progressPay2, handleWriteStorageProgressPay2 } = useStorage();
  const {
    valid: deliveryValid,
    issues: deliveryIssues,
    needsReconfigureDelivery,
    loadingDelivery,
    deliveryPending,
  } = useCheckoutDeliveryValidation();

  const allSucursalPickup = isAllSucursalDelivery(
    progressPay2?.dataPurchase as Record<string, unknown> | undefined,
  );

  useEffect(() => {
    getValuesStorage2();
  }, []);

  const selectedPayOption = optionsPago.find((option) => option.id === idMethodPay);

  return (
    <section>
      {productsToShow && productsToShow?.length > 0 ? (
        <>
          <TimelineComponent activeStep={2} />
          <div className="container-tabla checkout-panel mt-2">
            <div
              className="header-container-tabla w-[100%] p-2 bg-[#666666]"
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
            </div>

            {needsReconfigureDelivery ? (
              <Alert severity="warning" className="mt-2 mx-2">
                Agregaste productos de otro proveedor o sucursal. Debes
                configurar las opciones de entrega para ese grupo antes de
                continuar.
              </Alert>
            ) : null}

            {!loadingDelivery && !deliveryValid && deliveryIssues.length > 0 ? (
              <Alert severity="warning" className="mt-2 mx-2">
                {deliveryIssues.map((issue) => (
                  <div key={`${issue.code}-${issue.groupKey}`}>
                    • {issue.message}
                  </div>
                ))}
              </Alert>
            ) : null}

            <div className="grid grid-cols-[1fr]">
              <div className="flex items-center flex-col p-3">
                <div>
                  <h5
                    style={{
                      fontWeight: "bold",
                      fontSize: "17px",
                      color: "#666666",
                    }}
                  >
                    ¿Cómo deseas pagar tus productos?
                  </h5>
                </div>

                <div className="border rounded checkout-payment-options mt-3">
                  {optionsPago
                    .filter((option) => {
                      if (!allSucursalPickup) {
                        return (
                          option.value != "efectivo_al_recoger" &&
                          option.value != "tarjeta_al_recoger"
                        );
                      }
                      return true;
                    })
                    .map((pag_, index) => {
                      return (
                        <div
                          className="flex items-center relative py-2 px-3"
                          style={{ borderBottom: "1px solid #ccc" }}
                          key={index}
                          onClick={() => handleSelectOptionPayById(pag_.id)}
                        >
                          <input
                            type="radio"
                            value={pag_.id}
                            name="pago"
                            id={pag_.value}
                            className="mx-2"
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
                                className="text-[#666666] mx-2"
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
              </div>
            </div>

            {productsToShow && (
              <div className="w-full flex justify-end items-center gap-5 checkout-summary-actions">
                <button
                  onClick={() => onRouterLink("/opciones-entrega")}
                  className="border py-2 px-5 text-black rounded"
                >
                  Atrás
                </button>
                <button
                  className="checkout-btn checkout-btn--primary disabled:opacity-60"
                  disabled={
                    needsReconfigureDelivery || deliveryPending || !deliveryValid
                  }
                  onClick={() => {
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
                      needsReconfigureDelivery ||
                      deliveryPending ||
                      !deliveryValid
                    ) {
                      setDataModal({
                        isOpen: true,
                        type: "warning",
                        title: "Entrega incompleta",
                        message:
                          "Configura las opciones de entrega para todos los grupos de productos (proveedor/sucursal) antes de continuar.",
                        confirmLabel: "Ir a entrega",
                        cancelLabel: "Cerrar",
                        onClose: () =>
                          setDataModal((prev) => ({ ...prev, isOpen: false })),
                        onConfirm: () => {
                          setDataModal((prev) => ({ ...prev, isOpen: false }));
                          localStorage.setItem(
                            "checkout_step",
                            String(CheckoutStep.OPCIONES_ENTREGA),
                          );
                          onRouterLink(
                            checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA],
                          );
                        },
                      });
                      return;
                    }

                    handleWriteStorageProgressPay2({
                      pay: {
                        id: idMethodPay,
                        name: selectedPayOption?.value ?? "",
                      },
                    });
                    localStorage.setItem(
                      "checkout_step",
                      String(CheckoutStep.RESUMEN),
                    );

                    onRouterLink("/resumen");
                  }}
                >
                  Continuar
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

export default FormaDePago;
