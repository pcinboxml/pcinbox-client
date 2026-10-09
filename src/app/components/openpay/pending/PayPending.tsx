"use client";

import { ChargesOpenPay } from "@/app/interfaces/openpay/charges.interface";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import { useTheContext } from "@/app/services/globalContext";
import usePasarelaDePagos from "@/app/services/pasarela-de-pagos/usePasarelaDePagos";
import useService from "@/app/services/useService";
import { Download, Hourglass } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Barcode from "react-barcode";
import { MdAutorenew } from "react-icons/md";
import { markCheckoutOrderPendingCleanup } from "@/app/utils/checkoutOrderCleanup";
import styles from "@/app/components/paymentResult/paymentResult.module.css";

function isBankTransferMethod(data: ChargesOpenPay | null) {
  const type = data?.payment_method?.type ?? data?.method;
  return type === "bank_transfer" || type === "bank_account" || type === "bank";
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

function methodLabel(data: ChargesOpenPay | null) {
  const type = data?.payment_method?.type;
  if (type === "store") return "Tienda / establecimiento";
  if (type === "bank_transfer" || type === "bank_account" || type === "bank") {
    return "Transferencia SPEI";
  }
  return "Pago pendiente";
}

const PayPending = ({
  dataPayOpenPay,
}: {
  dataPayOpenPay: ChargesOpenPay | null;
}) => {
  const { onRouterLink } = useService();
  const { requestGetPagos } = usePasarelaDePagos();
  const [loadingDownloadBar, setLoadingDownloadBar] = useState(false);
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

  const formatAmount = (value: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "mxn",
    }).format(value);

  const detailsName = methodLabel(dataPayOpenPay);
  const showBarcodeSection =
    Boolean(dataPayOpenPay?.payment_method?.reference) &&
    !isBankTransferMethod(dataPayOpenPay);

  const handleDownloadBar = async (valueBar: string) => {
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
    } catch {
      setLoadingDownloadBar(false);
    }
  };

  const resolveMethodPay = () => {
    if (dataPayOpenPay?.payment_method?.type == "card") {
      return dataPayOpenPay?.card?.type == "credit"
        ? "tarjeta_de_credito"
        : "tarjeta_de_debito";
    }
    return dataPayOpenPay?.payment_method?.type == "store"
      ? "oxxo"
      : "transferencia";
  };

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={`${styles.iconWrap} ${styles.iconPending}`}>
              <div className={styles.iconPulse} />
              <div className={styles.iconCircle}>
                <Hourglass size={26} strokeWidth={2.5} aria-hidden />
              </div>
            </div>
            <h1 className={styles.title}>Pago pendiente</h1>
            <p className={styles.subtitle}>{detailsName}</p>
          </div>

          {showBarcodeSection ? (
            <div className={styles.barcodeBox}>
              <p className={styles.barcodeLabel}>Referencia de pago</p>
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
                className={styles.btnSecondary}
                style={{ marginTop: 10, minHeight: 38, fontSize: "0.8rem" }}
                onClick={() =>
                  handleDownloadBar(
                    dataPayOpenPay?.payment_method?.reference ?? "",
                  )
                }
              >
                {loadingDownloadBar ? (
                  <MdAutorenew size={18} className="the-spinner loading-btn-spinner" />
                ) : (
                  <>
                    <Download size={14} aria-hidden />
                    Descargar código
                  </>
                )}
              </button>
            </div>
          ) : null}

          {isBankTransferMethod(dataPayOpenPay) ? (
            <div className={styles.panel}>
              <h3 className={styles.panelTitle}>Datos bancarios y pago</h3>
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
              <DetailRow label="Beneficiario" value="LIZBETH ORDAZ CAMACHO" mono />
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
              <DetailRow label="Método" value={detailsName} />
              <DetailRow
                label="ID de transacción"
                value={dataPayOpenPay!.id.toString()}
                mono
              />
            </div>
          ) : (
            <div className={styles.panel}>
              <DetailRow
                label="Monto a pagar"
                value={formatAmount(Number(dataPayOpenPay?.amount))}
                bold
              />
              <DetailRow label="Método" value={detailsName} />
              <DetailRow
                label="ID de transacción"
                value={dataPayOpenPay!.id.toString()}
                mono
              />
            </div>
          )}

          <div className={styles.alertBox}>
            Completa el pago con los datos indicados. Recibirás confirmación
            cuando se acredite.
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => {
                const orderId = dataPayOpenPay?.order_id;
                const methodPay = resolveMethodPay();
                markCheckoutOrderPendingCleanup(orderId);
                void clearCartAfterOrderPlaced(orderId);
                onRouterLink(
                  `/pay-end?id=${dataPayOpenPay?.id}&idOrder=${orderId}&method_pay=${methodPay}`,
                );
                socketPagos.current?.emit("updateOrder", {
                  idOrder: Number(dataPayOpenPay?.order_id),
                  method_pay: methodPay,
                  statusPay: "pending",
                  statusShip: "procesando",
                });
              }}
            >
              Continuar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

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
