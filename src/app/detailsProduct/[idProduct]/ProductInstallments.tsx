"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  MdCreditCard,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
} from "react-icons/md";
import useService from "@/app/services/useService";
import styles from "./productInstallments.module.css";

interface PayerCost {
  installments: number;
  installment_rate: number;
  discount_rate: number;
  labels: string[];
  installment_rate_collector: string[];
  min_allowed_amount: number;
  max_allowed_amount: number;
  recommended_message: string;
  installment_amount: number;
  total_amount: number;
  payment_method_option_id: string;
}

interface ProductInstallmentsProps {
  amount: number;
}

const ProductInstallments: React.FC<ProductInstallmentsProps> = ({
  amount,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [installments, setInstallments] = useState<PayerCost[]>([]);
  const [loading, setLoading] = useState(true);
  const { formatCurrency } = useService();

  useEffect(() => {
    const fetchInstallments = async () => {
      if (!amount || amount <= 0) return;
      try {
        setLoading(true);
        const API_PAGOS =
          process.env.NEXT_PUBLIC_API_URL_PAGOS ||
          "http://localhost:8009/api/v1";
        const response = await axios.get(
          `${API_PAGOS}/mercadopago/payment_methods/installments?amount=${amount}`,
        );

        if (
          response.data.ok &&
          response.data.data &&
          response.data.data.payer_costs
        ) {
          const allowedMonths = [1, 3, 6, 9, 12];
          const filteredInstallments = response.data.data.payer_costs.filter(
            (cost: PayerCost) => allowedMonths.includes(cost.installments),
          );
          setInstallments(filteredInstallments);
        }
      } catch (error) {
        console.error("Error fetching installments:", error);
      } finally {
        setLoading(false);
      }
    };

    void fetchInstallments();
  }, [amount]);

  if (loading) {
    return (
      <div className={styles.wrap} aria-hidden>
        <div className={styles.skeleton}>
          <div className={styles.skeletonIcon} />
          <div className={styles.skeletonText}>
            <div
              className={`${styles.skeletonLine} ${styles.skeletonLineLong}`}
            />
            <div
              className={`${styles.skeletonLine} ${styles.skeletonLineShort}`}
            />
          </div>
        </div>
      </div>
    );
  }

  if (installments.length === 0) return null;

  const maxInstallment = installments[installments.length - 1];
  const maxMonths = maxInstallment?.installments || 1;
  const minMonthlyAmount = maxInstallment?.installment_amount || amount;

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={styles.header}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <div className={styles.headerMain}>
          <span className={styles.headerIcon} aria-hidden>
            <MdCreditCard size={22} />
          </span>
          <div className={styles.headerCopy}>
            <p className={styles.headerTitle}>
              Págalo hasta en {maxMonths} meses con Mercado Pago
            </p>
            <p className={styles.headerSub}>
              desde <strong>{formatCurrency(minMonthlyAmount)}</strong> al mes
            </p>
            <span className={styles.headerToggle}>
              {isOpen ? "Ocultar" : "Ver más"}
            </span>
          </div>
        </div>
        <span className={styles.chevron} aria-hidden>
          {isOpen ? (
            <MdKeyboardArrowUp size={24} />
          ) : (
            <MdKeyboardArrowDown size={24} />
          )}
        </span>
      </button>

      {isOpen ? (
        <div className={styles.body}>
          <h4 className={styles.bodyTitle}>
            Elige las mensualidades que quieras
          </h4>
          <p className={styles.bodyHint}>
            Los intereses los cobra Mercado Pago al momento de pagar.
          </p>

          <div className={styles.list}>
            {installments.map((plan) => {
              const isOnePayment = plan.installments === 1;
              const hasNoInterest = plan.installment_rate === 0;

              return (
                <article
                  key={plan.installments}
                  className={`${styles.card} ${isOnePayment ? styles.cardCash : ""}`}
                >
                  <div className={styles.cardTop}>
                    <div className={styles.term}>
                      <span className={styles.termNumber}>
                        {plan.installments}
                      </span>
                      <span className={styles.termLabel}>
                        {isOnePayment ? "pago" : "meses"}
                      </span>
                    </div>

                    <span
                      className={`${styles.badge} ${
                        isOnePayment || hasNoInterest
                          ? styles.badgeOk
                          : styles.badgeInterest
                      }`}
                    >
                      {isOnePayment || hasNoInterest
                        ? "Sin intereses"
                        : "Con intereses"}
                    </span>
                  </div>

                  <div className={styles.cardBottom}>
                    <div className={styles.monthly}>
                      <span className={styles.monthlyAmount}>
                        {formatCurrency(plan.installment_amount)}
                      </span>
                      <span className={styles.monthlySuffix}>
                        {isOnePayment ? "de contado" : "/ mes"}
                      </span>
                    </div>

                    {!isOnePayment ? (
                      <div className={styles.total}>
                        <span className={styles.totalAmount}>
                          {formatCurrency(plan.total_amount)}
                        </span>
                        <span className={styles.totalLabel}>Total a pagar</span>
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ProductInstallments;
