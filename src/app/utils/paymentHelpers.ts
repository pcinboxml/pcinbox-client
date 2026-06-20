/** Utilidades compartidas para OpenPay y Mercado Pago */

const INVALID_MP_REF = new Set(["", "null", "undefined", "NaN"]);

export const isValidMpReference = (
  value: unknown,
): value is string | number => {
  if (value == null) return false;
  const normalized = String(value).trim();
  return normalized.length > 0 && !INVALID_MP_REF.has(normalized);
};

export const getMpOrderId = (payment: any): string | number | undefined => {
  const candidates = [
    payment?.metadata?.id_order,
    payment?.metadata?.idOrder,
    payment?.external_reference,
  ];

  for (const candidate of candidates) {
    if (isValidMpReference(candidate)) {
      return candidate;
    }
  }

  return undefined;
};

export const getMpUserId = (payment: any): string | number | undefined =>
  payment?.metadata?.id_user ?? payment?.metadata?.idUser;

export const getMpAmount = (payment: any): number => {
  const amount = Number(payment?.transaction_amount ?? payment?.amount ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

export const getMpPreferenceId = (payment: any): string | undefined => {
  const value = payment?.preference_id ?? payment?.preferenceId;
  return isValidMpReference(value) ? String(value) : undefined;
};

export const buildMpPayEndPath = (
  payment: any,
  preferenceId?: string | null,
): string | null => {
  const orderId = getMpOrderId(payment);
  const paymentId = payment?.id;

  if (!isValidMpReference(orderId) || !isValidMpReference(paymentId)) {
    return null;
  }

  const params = new URLSearchParams();
  params.set("id", String(paymentId));
  params.set("idOrder", String(orderId));
  params.set("method_pay", "mercadopago");

  const resolvedPreferenceId = preferenceId ?? getMpPreferenceId(payment);
  if (resolvedPreferenceId) {
    params.set("preference_id", resolvedPreferenceId);
  }

  return `/pay-end?${params.toString()}`;
};

/** Navegación post-pago MP: una sola vez, sin router.prefetch (evita spam en ngrok). */
export function navigateToMpPayEnd(path: string): boolean {
  if (typeof window === "undefined" || !path.startsWith("/pay-end")) {
    return false;
  }

  const key = `mp_pay_end_nav_${path}`;
  if (sessionStorage.getItem(key) === "1") {
    return false;
  }

  sessionStorage.setItem(key, "1");
  window.location.assign(path);
  return true;
}

export const enrichMpPaymentForDisplay = (
  payment: any,
  fallback?: {
    orderId?: string | null;
    preferenceId?: string | null;
    amount?: number | null;
  },
): any => {
  if (!payment) return payment;

  const orderId = getMpOrderId(payment) ?? fallback?.orderId ?? undefined;
  const preferenceId =
    getMpPreferenceId(payment) ?? fallback?.preferenceId ?? undefined;
  const amount =
    getMpAmount(payment) ||
    (fallback?.amount != null ? Number(fallback.amount) : 0);

  return {
    ...payment,
    transaction_amount: amount,
    preference_id: preferenceId ?? payment?.preference_id,
    metadata: {
      ...(payment.metadata || {}),
      ...(orderId != null
        ? { id_order: Number(orderId), idOrder: Number(orderId) }
        : {}),
    },
    external_reference:
      isValidMpReference(payment?.external_reference) && payment.external_reference
        ? payment.external_reference
        : orderId != null
          ? String(orderId)
          : payment?.external_reference,
  };
};

export const formatMpDate = (value?: string | Date | null): string => {
  if (!value) return "—";

  const parsed =
    value instanceof Date ? value : new Date(String(value).replace(" ", "T"));

  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("es-MX");
};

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
  return isValidMpReference(data.order_id);
}
