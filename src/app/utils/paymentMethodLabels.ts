export function formatPaymentMethod(method?: string | null): string {
  if (!method) return "—";

  const normalized = method.toLowerCase().replace(/[\s-]/g, "_");

  switch (normalized) {
    case "tarjeta_de_debito":
      return "Tarjeta de débito";
    case "tarjeta_de_credito":
      return "Tarjeta de crédito";
    case "efectivo":
    case "oxxo":
      return "Efectivo / OXXO";
    case "transferencia_bancaria":
      return "Transferencia bancaria";
    case "mercadopago":
    case "mercado_pago":
      return "Mercado Pago";
    case "openpay":
      return "OpenPay";
    case "card":
      return "Tarjeta";
    default:
      return method;
  }
}
