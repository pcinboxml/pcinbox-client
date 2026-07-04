"use client";

import { ChargesOpenPay } from "@/app/interfaces/openpay/charges.interface";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import { useTheContext } from "@/app/services/globalContext";
import usePasarelaDePagos from "@/app/services/pasarela-de-pagos/usePasarelaDePagos";
import useService from "@/app/services/useService";
import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Barcode from "react-barcode";
import { MdAutorenew } from "react-icons/md";
import {
  markCheckoutOrderPendingCleanup,
} from "@/app/utils/checkoutOrderCleanup";
import styles from "./payPending.module.css";

function isBankTransferMethod(data: ChargesOpenPay | null) {
  const type = data?.payment_method?.type ?? data?.method;
  return (
    type === "bank_transfer" ||
    type === "bank_account" ||
    type === "bank"
  );
}

function isOfflineOpenPayMethod(data: ChargesOpenPay | null) {
  const type = data?.payment_method?.type ?? data?.method;
  return (
    type === "store" ||
    type === "bank_transfer" ||
    type === "bank_account" ||
    type === "bank"
  );
}

const PayPending = ({
  dataPayOpenPay,
}: {
  dataPayOpenPay: ChargesOpenPay | null;
}) => {
  const { onRouterLink } = useService();
  const { requestGetPagos } = usePasarelaDePagos();
  const [loadingDownloadBar, setLoadingDownloadBar] = useState<boolean>(false);
  const { socketPagos } = useTheContext();
  const { clearCartAfterOrderPlaced } = useCheckoutSession();
  const cleanedUpRef = useRef(false);

  useEffect(() => {
    if (!dataPayOpenPay || cleanedUpRef.current) return;
    if (!isOfflineOpenPayMethod(dataPayOpenPay)) return;

    cleanedUpRef.current = true;
    const orderId = dataPayOpenPay.order_id;
    markCheckoutOrderPendingCleanup(orderId);
    void clearCartAfterOrderPlaced(orderId);
  }, [dataPayOpenPay, clearCartAfterOrderPlaced]);

  const formatAmount = (value: number) => {
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "mxn",
    }).format(value);
  };

  const getPaymentMethodDetails = () => {
    switch (dataPayOpenPay?.payment_method?.type) {
      case "store":
        return {
          name: "Tienda",
          icon: "🏪",
          color: "from-amber-500 to-orange-600",
        };
      case "bank_transfer":
      case "bank_account":
      case "bank":
        return {
          name: "Transferencia SPEI",
          icon: "🏦",
          color: "from-amber-500 to-orange-600",
        };
      default:
        return {
          name: "Pago Pendiente",
          icon: "⏳",
          color: "from-amber-500 to-orange-600",
        };
    }
  };

  const details = getPaymentMethodDetails();
  const showBarcodeSection =
    Boolean(dataPayOpenPay?.payment_method?.reference) &&
    !isBankTransferMethod(dataPayOpenPay);

  const handleDownloadBar = async (valueBar: any) => {
    try {
      setLoadingDownloadBar(true);
      const resp = await requestGetPagos(
        `/codeOxxo/downloadCodeBar/${valueBar}`,
        true,
      );
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `barcode-${valueBar}.png`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      setLoadingDownloadBar(false);
    } catch (error) {
      setLoadingDownloadBar(false);
    }
  };

  return (
    <div
      className={`${styles.root} bg-gradient-to-br ${details.color}`}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={styles.bgOrbA} />
        <div className={styles.bgOrbB} />
      </div>

      <div className={styles.shell}>
        <div className={`${styles.card} ${styles.cardAnimated}`}>
          <div className={styles.header}>
            <div className={styles.clockWrap}>
              <div className={styles.clockPulse} />
              <div className={styles.clockFace}>
                <div className={styles.clockInner}>
                  <div className={styles.clockHour} />
                  <div className={styles.clockMinute} />
                </div>
              </div>
            </div>

            <h1 className={styles.title}>
              <span>{details.icon}</span>
              Pago Pendiente
            </h1>
          </div>

          {showBarcodeSection ? (
            <div className={styles.barcodeBox}>
              <p className={styles.barcodeLabel}>Referencia de Pago</p>
              <div className={styles.barcodeWrap}>
                <Barcode
                  value={dataPayOpenPay?.payment_method?.reference ?? ""}
                  height={46}
                  width={1.35}
                  fontSize={12}
                />
              </div>
              <button
                type="button"
                disabled={loadingDownloadBar}
                onClick={() =>
                  handleDownloadBar(dataPayOpenPay?.payment_method?.reference)
                }
                className={styles.downloadBtn}
              >
                {loadingDownloadBar ? (
                  <MdAutorenew size={18} className="the-spinner" />
                ) : (
                  <>
                    <Download className="w-3 h-3 mr-1" />
                    Descargar código
                  </>
                )}
              </button>
            </div>
          ) : null}

          {isBankTransferMethod(dataPayOpenPay) ? (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>
                <svg
                  className="w-4 h-4 text-blue-600 shrink-0"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                  aria-hidden
                >
                  <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
                  <path
                    fillRule="evenodd"
                    d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z"
                    clipRule="evenodd"
                  />
                </svg>
                Datos bancarios y pago
              </h3>
              <DetailRow
                label="Banco"
                value={dataPayOpenPay?.payment_method.bank!}
              />
              {dataPayOpenPay?.payment_method?.clabe ? (
                <DetailRow
                  label="CLABE"
                  value={dataPayOpenPay.payment_method.clabe}
                  mono
                />
              ) : null}
              <DetailRow
                label="Beneficiario"
                value="LIZBETH ORDAZ CAMACHO"
                mono
              />
              <DetailRow
                label="Referencia"
                value={dataPayOpenPay?.payment_method?.name!}
                mono
              />
              <DetailRow
                label="Monto a pagar"
                value={formatAmount(Number(dataPayOpenPay?.amount))}
                bold
              />
              <DetailRow label="Método seleccionado" value={details.name} />
              <DetailRow
                label="ID de transacción"
                value={dataPayOpenPay!.id.toString()}
                mono
              />
            </div>
          ) : (
            <div className={styles.section}>
              <DetailRow
                label="Monto a pagar"
                value={formatAmount(Number(dataPayOpenPay?.amount))}
                bold
              />
              <DetailRow label="Método seleccionado" value={details.name} />
              <DetailRow
                label="ID de transacción"
                value={dataPayOpenPay!.id.toString()}
                mono
              />
            </div>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              onClick={() => {
                const orderId = dataPayOpenPay?.order_id;
                markCheckoutOrderPendingCleanup(orderId);
                void clearCartAfterOrderPlaced(orderId);
                onRouterLink(
                  `/pay-end?id=${dataPayOpenPay?.id}&idOrder=${
                    dataPayOpenPay?.order_id
                  }&method_pay=${
                    dataPayOpenPay?.payment_method?.type == "card"
                      ? dataPayOpenPay?.card?.type == "credit"
                        ? "tarjeta_de_credito"
                        : "tarjeta_de_debito"
                      : dataPayOpenPay?.payment_method?.type == "store"
                        ? "oxxo"
                        : "transferencia"
                  }`,
                );
                socketPagos.current?.emit("updateOrder", {
                  idOrder: Number(dataPayOpenPay?.order_id),
                  method_pay:
                    dataPayOpenPay?.payment_method?.type == "card"
                      ? dataPayOpenPay?.card?.type == "credit"
                        ? "tarjeta_de_credito"
                        : "tarjeta_de_debito"
                      : dataPayOpenPay?.payment_method?.type == "store"
                        ? "oxxo"
                        : "transferencia",
                  statusPay: "pending",
                  statusShip: "procesando",
                });
              }}
              className={styles.continueBtn}
            >
              Continuar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Componente auxiliar para las filas de detalles
function DetailRow({
  label,
  value,
  mono = false,
  bold = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
}) {
  return (
    <div className={styles.detailRow}>
      <span className={styles.detailLabel}>{label}</span>
      <span
        className={`${styles.detailValue} ${mono ? styles.detailValueMono : ""} ${
          bold ? styles.detailValueBold : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default PayPending;
