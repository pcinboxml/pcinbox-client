"use client";

import { useState } from "react";
import { Clock, FileText, DollarSign, Hash, X } from "lucide-react";
import { ChargesOpenPay } from "@/app/interfaces/openpay/charges.interface";
import { MdAutorenew } from "react-icons/md";
import usePasarelaDePagos from "@/app/services/pasarela-de-pagos/usePasarelaDePagos";
import useStorage from "@/app/services/useStorage";
import styles from "@/app/components/paymentResult/paymentResult.module.css";

const Failed = ({
  dataPayOpenPay,
}: {
  dataPayOpenPay: ChargesOpenPay | null;
}) => {
  const { requestPostPagos } = usePasarelaDePagos();
  const [loadingRetryPayment, setLoadingRetryPayment] = useState(false);
  const { progressPay } = useStorage();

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
            <h1 className={styles.title}>Pago rechazado</h1>
            <p className={styles.subtitle}>La transacción no se completó</p>
          </div>

          <div className={styles.amountBox}>
            <p className={styles.amountLabel}>Monto</p>
            <p className={styles.amountValue}>
              ${dataPayOpenPay?.amount.toFixed(2)}{" "}
              <span style={{ fontSize: "0.9rem", fontWeight: 700 }}>MXN</span>
            </p>
          </div>

          <div className={styles.panel}>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>
                <Hash size={14} style={{ display: "inline", marginRight: 4 }} />
                ID de transacción
              </span>
              <span className={`${styles.detailValue} ${styles.detailValueMono}`}>
                {dataPayOpenPay?.id}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>
                <Clock size={14} style={{ display: "inline", marginRight: 4 }} />
                Fecha y hora
              </span>
              <span className={styles.detailValue}>
                {new Date(dataPayOpenPay!.operation_date).toLocaleString()}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>
                <FileText
                  size={14}
                  style={{ display: "inline", marginRight: 4 }}
                />
                Descripción
              </span>
              <span className={styles.detailValue}>
                {dataPayOpenPay?.description}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>
                <DollarSign
                  size={14}
                  style={{ display: "inline", marginRight: 4 }}
                />
                Estado
              </span>
              <span className={styles.statusPill}>Rechazado</span>
            </div>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              disabled={loadingRetryPayment}
              className={styles.btnPrimary}
              onClick={async () => {
                try {
                  setLoadingRetryPayment(true);
                  const resp = await requestPostPagos(
                    {
                      orderId: dataPayOpenPay?.order_id,
                      idUser: localStorage.getItem("idUser"),
                      idAddress: progressPay.optionSend?.address,
                    },
                    "/openpay/retryPaymentOpenPay",
                  );
                  setLoadingRetryPayment(false);
                  if (resp.status == 200) {
                    location.href = resp.data.data.checkout_link;
                  }
                } catch {
                  setLoadingRetryPayment(false);
                }
              }}
            >
              {loadingRetryPayment ? (
                <MdAutorenew size={20} className="the-spinner loading-btn-spinner" />
              ) : (
                "Intentar de nuevo"
              )}
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                location.href = "https://wa.me/524775334127";
              }}
            >
              Contactar soporte
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Failed;
