"use client";

import useService from "@/app/services/useService";
import {
  buildMpPayEndPath,
  getMpAmount,
  getMpOrderId,
  navigateToMpPayEnd,
} from "@/app/utils/paymentHelpers";
import { Hourglass } from "lucide-react";
import styles from "@/app/components/paymentResult/paymentResult.module.css";

const PendingMP = ({
  dataMpPay,
  preferenceId,
}: {
  dataMpPay: any;
  preferenceId?: string | null;
}) => {
  const { onRouterLink } = useService();
  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
      minimumFractionDigits: 2,
    }).format(value);

  const orderId = getMpOrderId(dataMpPay);
  const amount = getMpAmount(dataMpPay);
  const payEndPath = buildMpPayEndPath(dataMpPay, preferenceId);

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
            <p className={styles.subtitle}>
              Estamos procesando tu pago con Mercado Pago
            </p>
          </div>

          <div className={styles.alertBox}>
            Verificación en proceso
            <p className={styles.alertBoxMuted}>
              Recibirás un correo cuando se confirme. No es necesario pagar de
              nuevo.
            </p>
          </div>

          <div className={styles.amountBox}>
            <p className={styles.amountLabel}>Monto</p>
            <p className={styles.amountValue}>{formatCurrency(amount)}</p>
          </div>

          <div className={styles.panel}>
            {orderId != null ? (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Número de orden</span>
                <span className={styles.detailValue}>#{orderId}</span>
              </div>
            ) : null}
            {dataMpPay?.id ? (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>ID de transacción</span>
                <span
                  className={`${styles.detailValue} ${styles.detailValueMono}`}
                >
                  {dataMpPay.id}
                </span>
              </div>
            ) : null}
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => window.location.reload()}
            >
              Verificar estado
            </button>
            {payEndPath ? (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => navigateToMpPayEnd(payEndPath)}
              >
                Ver detalle del pedido
              </button>
            ) : null}
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => onRouterLink("/principal")}
            >
              Volver al inicio
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PendingMP;
