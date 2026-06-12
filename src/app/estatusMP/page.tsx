"use client";

import { useEffect, useState, Suspense } from "react";
import dynamic from "next/dynamic";
import { GridLoader } from "react-spinners";

import NotFound from "../components/openpay/notFound/NotFound";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import SuccessMP from "../components/mercadopago/success/SuccessMP";
import FailedMP from "../components/mercadopago/failed/FailedMP";
import PendingMP from "../components/mercadopago/pending/PendingMP";
import { useSafeSearchParams } from "../hooks/useSafeSearchParams";
import useStorage from "../services/useStorage";

const EstatusMPContent = () => {
  const { get } = useSafeSearchParams();
  const paymentId = get("payment_id");
  const preferenceId = get("preference_id");
  const merchantOrderId = get("merchant_order_id");
  const statusParam = get("status");

  const { requestPostPagos } = usePasarelaDePagos();
  const { resetCheckoutProgress } = useStorage();
  const [checkoutCleared, setCheckoutCleared] = useState(false);

  const [dataMpPay, setDataMpPay] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!paymentId && !preferenceId && !merchantOrderId) {
      setError(true);
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(false);

        const resp = await requestPostPagos(
          {
            idUser: localStorage.getItem("idUser"),
            paymentId: paymentId || undefined,
            preferenceId,
          },
          "/mercadopago/getPaymentById",
        );

        if (resp.status === 200 && resp.data?.data?.data) {
          setDataMpPay(resp.data.data.data);
        } else {
          setError(true);
        }
      } catch {
        if (preferenceId && statusParam) {
          setDataMpPay({
            status:
              statusParam === "approved"
                ? "approved"
                : statusParam === "rejected"
                  ? "rejected"
                  : "pending",
            id: paymentId || "",
            metadata: {},
            transaction_amount: 0,
          });
        } else {
          setError(true);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [paymentId, preferenceId, merchantOrderId, statusParam]);

  useEffect(() => {
    if (!dataMpPay?.status || checkoutCleared) return;

    // Solo limpiar cuando el pago está confirmado (no en pending/in_process).
    if (dataMpPay.status !== "approved") return;

    setCheckoutCleared(true);
    resetCheckoutProgress();
  }, [dataMpPay?.status, checkoutCleared, resetCheckoutProgress]);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "60vh",
        }}
      >
        <GridLoader color="#bb3d4b" size={20} aria-label="Cargando..." />
      </div>
    );
  }

  if (error || !dataMpPay?.status) {
    return (
      <NotFound
        title="Transacción no encontrada"
        description="No pudimos localizar la transacción. Si ya pagaste, revisa tu correo o el historial de compras."
      />
    );
  }

  switch (dataMpPay.status) {
    case "rejected":
    case "cancelled":
      return <FailedMP dataMpPay={dataMpPay} />;
    case "approved":
      return <SuccessMP dataMpPay={dataMpPay} />;
    case "pending":
    case "in_process":
    case "in_mediation":
      return <PendingMP dataMpPay={dataMpPay} />;
    default:
      return <PendingMP dataMpPay={dataMpPay} />;
  }
};

const EstatusMPDynamic = dynamic(() => Promise.resolve(EstatusMPContent), {
  ssr: false,
});

const EstatusMP = () => (
  <Suspense
    fallback={
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "60vh",
        }}
      >
        <GridLoader color="#bb3d4b" size={20} aria-label="Cargando..." />
      </div>
    }
  >
    <EstatusMPDynamic />
  </Suspense>
);

export default EstatusMP;
