"use client";

import useService from "@/app/services/useService";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import { useEffect, useRef } from "react";
import { Check, ShieldCheck } from "lucide-react";
import styles from "@/app/components/paymentResult/paymentResult.module.css";

const SuccessMP = ({ dataMpPay }: { dataMpPay: any }) => {
  const { onRouterLink } = useService();
  const { clearCartAfterPaymentConfirmed } = useCheckoutSession();
  const cartClearedRef = useRef(false);
  const orderIdFromMeta =
    dataMpPay?.metadata?.id_order ?? dataMpPay?.metadata?.idOrder ?? "";

  useEffect(() => {
    if (cartClearedRef.current) return;
    cartClearedRef.current = true;
    void clearCartAfterPaymentConfirmed(orderIdFromMeta || undefined);
  }, [clearCartAfterPaymentConfirmed, orderIdFromMeta]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
      minimumFractionDigits: 2,
    }).format(value);

  const hasCard = dataMpPay?.card && Object.keys(dataMpPay.card).length > 0;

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
              {formatCurrency(dataMpPay?.transaction_amount)}
            </p>
          </div>

          <div className={styles.panel}>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Número de orden</span>
              <span className={styles.detailValue}>#{orderIdFromMeta}</span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>ID de transacción</span>
              <span className={`${styles.detailValue} ${styles.detailValueMono}`}>
                {dataMpPay?.id}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Fecha y hora</span>
              <span className={styles.detailValue}>
                {new Date(dataMpPay?.date_approved).toLocaleString("es-MX", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Método de pago</span>
              <span className={styles.detailValue}>
                {hasCard
                  ? dataMpPay?.card?.tags?.[0] === "credit"
                    ? "Tarjeta de crédito"
                    : "Tarjeta de débito"
                  : "Pagado con saldo"}
              </span>
            </div>
            {hasCard ? (
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>No. tarjeta</span>
                <span className={styles.detailValue}>
                  {dataMpPay?.card?.last_four_digits}
                </span>
              </div>
            ) : null}
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Estado</span>
              <span className={styles.statusPill}>Aprobado</span>
            </div>
          </div>

          <div className={styles.badge}>
            <ShieldCheck className={styles.badgeIcon} aria-hidden />
            <span>Transacción protegida por Mercado Pago</span>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => {
                onRouterLink(
                  `/pay-end?id=${dataMpPay?.id}&idOrder=${orderIdFromMeta}&method_pay=mercadopago&provider=mp`,
                );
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

export default SuccessMP;
