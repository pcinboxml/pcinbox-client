/** Utilidades compartidas para OpenPay y Mercado Pago */

export const getMpOrderId = (payment: any): string | number | undefined =>
  payment?.metadata?.id_order ??
  payment?.metadata?.idOrder ??
  payment?.external_reference;

export const getMpUserId = (payment: any): string | number | undefined =>
  payment?.metadata?.id_user ?? payment?.metadata?.idUser;

export const getMpAmount = (payment: any): number =>
  Number(payment?.transaction_amount ?? payment?.amount ?? 0);

export const normalizePaymentForPayEnd = (
  raw: any,
  methodPay?: string,
  fallbackOrderId?: string | null,
) => {
  if (!raw) return null;

  const isMercadoPago =
    methodPay === "mercadopago" ||
    raw?.transaction_amount != null ||
    raw?.payment_type_id != null;

  if (isMercadoPago) {
    const orderId = getMpOrderId(raw) ?? fallbackOrderId;
    return {
      id: raw.id?.toString() ?? "",
      order_id: orderId != null ? String(orderId) : "",
      amount: getMpAmount(raw),
      status: raw.status,
      payment_method: {
        type: raw.payment_type_id === "account_money" ? "wallet" : "card",
      },
      _provider: "mercadopago" as const,
    };
  }

  return {
    ...raw,
    order_id: raw.order_id ?? fallbackOrderId ?? "",
    _provider: "openpay" as const,
  };
};

/** Indica si el pago está confirmado y es seguro limpiar el checkout. */
export function isPaymentConfirmedForCleanup(
  provider: "openpay" | "mercadopago" | string | undefined,
  status: string | undefined,
): boolean {
  if (!status) return false;
  if (provider === "mercadopago") return status === "approved";
  if (provider === "openpay") return status === "completed";
  return false;
}

/** Pedido creado con datos mínimos válidos (evita limpiar tras error de API). */
export function isValidOrderForPayEnd(data: {
  order_id?: string | null;
  amount?: number | null;
  status?: string;
} | null): boolean {
  if (!data?.order_id) return false;
  return true;
}
