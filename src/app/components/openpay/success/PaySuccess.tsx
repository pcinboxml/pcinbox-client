"use client";

import { ChargesOpenPay } from "@/app/interfaces/openpay/charges.interface";
import useService from "@/app/services/useService";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import { useEffect, useRef, useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import styles from "@/app/components/paymentResult/paymentResult.module.css";

const PaySuccess = ({
  dataPayOpenPay,
}: {
  dataPayOpenPay: ChargesOpenPay | null;
}) => {
  const { onRouterLink } = useService();
  const { clearCartAfterPaymentConfirmed } = useCheckoutSession();
  const [loadingRoute, setLoadingRoute] = useState(false);
  const cartClearedRef = useRef(false);

  useEffect(() => {
    if (cartClearedRef.current) return;
    cartClearedRef.current = true;
    void clearCartAfterPaymentConfirmed(dataPayOpenPay?.order_id);
  }, [clearCartAfterPaymentConfirmed, dataPayOpenPay?.order_id]);

  const formatAmount = (value: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "mxn",
    }).format(value);

  const methodPayPath =
    dataPayOpenPay?.method === "card"
      ? dataPayOpenPay?.card?.type === "credit"
        ? "tarjeta_de_credito"
        : "tarjeta_de_debito"
      : dataPayOpenPay?.method === "store"
        ? "oxxo"
        : "transferencia";

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={`${styles.iconWrap} ${styles.iconSuccess}`}>
              <div className={styles.iconPulse} />
              <div className={styles.iconCircle}>
                <Check size={28} strokeWidth={3} aria-hidden />
              </div>
            </div>
            <h1 className={styles.title}>¡Pago exitoso!</h1>
            <p className={styles.subtitle}>Tu pago se procesó correctamente</p>
          </div>

          <div className={styles.amountBox}>
            <p className={styles.amountLabel}>Monto pagado</p>
            <p className={styles.amountValue}>
              {formatAmount(Number(dataPayOpenPay?.amount))}
            </p>
          </div>

          <div className={styles.panel}>
            {dataPayOpenPay?.order_id ? (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Número de orden</span>
                <span className={styles.detailValue}>
                  #{dataPayOpenPay.order_id}
                </span>
              </div>
            ) : null}
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>ID de transacción</span>
              <span className={`${styles.detailValue} ${styles.detailValueMono}`}>
                {dataPayOpenPay?.id}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Fecha y hora</span>
              <span className={styles.detailValue}>
                {new Date(dataPayOpenPay?.creation_date!).toLocaleString()}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Método de pago</span>
              <span className={styles.detailValue}>
                {dataPayOpenPay?.card?.card_number}
              </span>
            </div>
            {dataPayOpenPay?.payment_plan ? (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Meses sin intereses</span>
                <span className={styles.detailValue}>
                  {dataPayOpenPay.payment_plan.payments.toString()}
                </span>
              </div>
            ) : null}
          </div>

          <div className={styles.badge}>
            <ShieldCheck className={styles.badgeIcon} aria-hidden />
            <span>Transacción segura y verificada</span>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              disabled={loadingRoute}
              className={styles.btnPrimary}
              onClick={() => {
                setLoadingRoute(true);
                onRouterLink(
                  `/pay-end?id=${dataPayOpenPay?.id}&idOrder=${dataPayOpenPay?.order_id}&method_pay=${methodPayPath}`,
                );
                setLoadingRoute(false);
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

export default PaySuccess;
