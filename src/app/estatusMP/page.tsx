"use client";



import { useEffect, useRef, useState, Suspense } from "react";

import dynamic from "next/dynamic";

import { GridLoader } from "react-spinners";



import NotFound from "../components/openpay/notFound/NotFound";

import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";

import SuccessMP from "../components/mercadopago/success/SuccessMP";

import FailedMP from "../components/mercadopago/failed/FailedMP";

import PendingMP from "../components/mercadopago/pending/PendingMP";

import { useSafeSearchParams } from "../hooks/useSafeSearchParams";

import useStorage from "../services/useStorage";

import {

  clearMercadoPagoPendingCheckout,

  readMercadoPagoPendingCheckout,

} from "../utils/checkoutStorage";

import { enrichMpPaymentForDisplay } from "../utils/paymentHelpers";



const EstatusMPContent = () => {

  const { get } = useSafeSearchParams();

  const paymentId = get("payment_id") || get("collection_id");

  const preferenceId = get("preference_id");

  const merchantOrderId = get("merchant_order_id");

  const externalReference = get("external_reference");

  const statusParam = get("status") || get("collection_status");



  const { requestPostPagos } = usePasarelaDePagos();

  const { resetCheckoutProgress } = useStorage();

  const [checkoutCleared, setCheckoutCleared] = useState(false);

  const fetchStartedRef = useRef(false);



  const [dataMpPay, setDataMpPay] = useState<any | null>(null);

  const [resolvedPreferenceId, setResolvedPreferenceId] = useState<string | null>(

    null,

  );

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(false);



  useEffect(() => {

    if (fetchStartedRef.current) return;

    fetchStartedRef.current = true;



    const pending = readMercadoPagoPendingCheckout();

    const resolvedPref =

      preferenceId || pending.preferenceId || null;

    const resolvedPayment = paymentId || undefined;

    const fallbackOrderId =

      externalReference && externalReference !== "null"

        ? externalReference

        : pending.orderId;



    setResolvedPreferenceId(resolvedPref);



    if (!resolvedPayment && !resolvedPref && !merchantOrderId) {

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
            paymentId: resolvedPayment,
            preferenceId: resolvedPref || undefined,
          },
          "/mercadopago/getPaymentById",
          { silent: true },
        );



        if (resp.status === 200 && resp.data?.data?.data) {

          setDataMpPay(

            enrichMpPaymentForDisplay(resp.data.data.data, {

              orderId: fallbackOrderId,

              preferenceId: resolvedPref,

            }),

          );

          return;

        }



        setError(true);

      } catch {

        if (resolvedPref || resolvedPayment || statusParam) {

          setDataMpPay(

            enrichMpPaymentForDisplay(

              {

                status:

                  statusParam === "approved"

                    ? "approved"

                    : statusParam === "rejected"

                      ? "rejected"

                      : "pending",

                id: resolvedPayment || "",

                preference_id: resolvedPref,

              },

              {

                orderId: fallbackOrderId,

                preferenceId: resolvedPref,

                amount: 0,

              },

            ),

          );

        } else {

          setError(true);

        }

      } finally {

        setLoading(false);

      }

    };



    fetchData();

  }, [

    paymentId,

    preferenceId,

    merchantOrderId,

    externalReference,

    statusParam,

    requestPostPagos,

  ]);



  useEffect(() => {

    if (!dataMpPay?.status || checkoutCleared) return;

    if (dataMpPay.status !== "approved") return;



    setCheckoutCleared(true);

    clearMercadoPagoPendingCheckout();

    resetCheckoutProgress();

  }, [checkoutCleared, dataMpPay?.status, resetCheckoutProgress]);



  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#009ee3]">
        <GridLoader color="#ffffff" size={20} aria-label="Cargando..." />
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

      return (

        <FailedMP

          dataMpPay={dataMpPay}

          preferenceId={resolvedPreferenceId}

        />

      );

    case "approved":

      return (

        <SuccessMP

          dataMpPay={dataMpPay}

          preferenceId={resolvedPreferenceId}

        />

      );

    case "pending":

    case "in_process":

    case "in_mediation":

      return (

        <PendingMP

          dataMpPay={dataMpPay}

          preferenceId={resolvedPreferenceId}

        />

      );

    default:

      return (

        <PendingMP

          dataMpPay={dataMpPay}

          preferenceId={resolvedPreferenceId}

        />

      );

  }

};



const EstatusMPDynamic = dynamic(() => Promise.resolve(EstatusMPContent), {

  ssr: false,

});



const EstatusMP = () => (
  <Suspense
    fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#009ee3]">
        <GridLoader color="#ffffff" size={20} aria-label="Cargando..." />
      </div>
    }
  >
    <EstatusMPDynamic />

  </Suspense>

);



export default EstatusMP;

