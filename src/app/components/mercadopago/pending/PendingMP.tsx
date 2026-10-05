"use client";

import useService from "@/app/services/useService";
import {
  buildMpPayEndPath,
  getMpAmount,
  getMpOrderId,
  navigateToMpPayEnd,
} from "@/app/utils/paymentHelpers";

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
    <div
      className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f59e0b] to-[#d97706] overflow-x-hidden"
      style={{ padding: "20px" }}
    >
      <div className="max-w-[512px] w-full relative z-10">
        <div
          className="bg-white dark:bg-zinc-900 rounded-3xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.3)] border border-transparent dark:border-zinc-700"
          style={{ padding: "40px" }}
        >
          <div className="text-center" style={{ marginBottom: "24px" }}>
            <h1
              className="text-[30px] font-bold text-[#f59e0b] dark:text-amber-400"
              style={{ marginBottom: "8px" }}
            >
              Pago pendiente
            </h1>
            <p className="text-base text-gray-500 dark:text-zinc-400">
              Estamos procesando tu pago con Mercado Pago
            </p>
          </div>

          <div
            className="bg-gradient-to-br from-[#fef3c7] to-[#fde68a] dark:from-amber-950/50 dark:to-amber-900/40 rounded-2xl text-center border-2 border-[#fcd34d] dark:border-amber-700"
            style={{ padding: "20px", marginBottom: "20px" }}
          >
            <p className="text-lg font-semibold text-[#d97706] dark:text-amber-300">
              Verificación en proceso
            </p>
            <p className="text-sm text-[#78350f] dark:text-amber-200/80 mt-2">
              Recibirás un correo cuando se confirme. No es necesario pagar de
              nuevo.
            </p>
          </div>

          <div
            className="bg-gray-50 dark:bg-zinc-800 rounded-xl text-center"
            style={{ padding: "16px", marginBottom: "20px" }}
          >
            <p className="text-sm text-gray-500 dark:text-zinc-400">Monto</p>
            <p className="text-[28px] font-bold text-gray-700 dark:text-zinc-100">
              {formatCurrency(amount)}
            </p>
          </div>

          <div
            className="bg-gray-50 dark:bg-zinc-800 rounded-2xl"
            style={{ padding: "16px", marginBottom: "24px" }}
          >
            {orderId != null && (
              <div className="flex justify-between py-2 border-b border-gray-200 dark:border-zinc-700">
                <span className="text-sm text-gray-600 dark:text-zinc-400">Número de orden</span>
                <span className="text-sm font-semibold dark:text-zinc-100">#{orderId}</span>
              </div>
            )}
            {dataMpPay?.id && (
              <div className="flex justify-between py-2">
                <span className="text-sm text-gray-600 dark:text-zinc-400">ID de transacción</span>
                <span className="text-sm font-semibold font-mono dark:text-zinc-100">
                  {dataMpPay.id}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full bg-[#f59e0b] text-white font-semibold rounded-lg cursor-pointer text-base"
              style={{ padding: "14px 16px" }}
            >
              Verificar estado
            </button>
            {payEndPath && (
              <button
                type="button"
                onClick={() => navigateToMpPayEnd(payEndPath)}
                className="w-full bg-[#009ee3] text-white font-semibold rounded-lg cursor-pointer text-base"
                style={{ padding: "14px 16px" }}
              >
                Ver detalle del pedido
              </button>
            )}
            <button
              type="button"
              onClick={() => onRouterLink("/principal")}
              className="w-full bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 font-semibold rounded-lg cursor-pointer text-base"
              style={{ padding: "14px 16px" }}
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
