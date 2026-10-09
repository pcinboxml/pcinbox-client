"use client";

import useService from "@/app/services/useService";
import { getMpAmount, getMpOrderId } from "@/app/utils/paymentHelpers";
import { X } from "lucide-react";
import styles from "@/app/components/paymentResult/paymentResult.module.css";

const FailedMP = ({
  dataMpPay,
  preferenceId: _preferenceId,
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

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={`${styles.iconWrap} ${styles.iconFailed}`}>
              <div className={styles.iconPulse} />
              <div className={styles.iconCircle}>
                <X size={28} strokeWidth={3} aria-hidden />
              </div>
            </div>
            <h1 className={styles.title}>Pago no procesado</h1>
            <p className={styles.subtitle}>
              Tu pago con Mercado Pago no pudo completarse
            </p>
          </div>

          <div className={styles.alertBox}>
            {dataMpPay?.status_detail
              ? dataMpPay.status_detail.replace(/_/g, " ")
              : "El pago fue rechazado o cancelado"}
          </div>

          <div className={styles.amountBox}>
            <p className={styles.amountLabel}>Monto intentado</p>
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
              onClick={() => onRouterLink("/forma-de-pago")}
            >
              Intentar nuevamente
            </button>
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

export default FailedMP;
