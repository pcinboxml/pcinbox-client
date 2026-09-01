"use client";

import ImgWithFallback from "../components/imageWithFallback/ImgWithFallback";
import style from "./resumen.module.css";

type PaymentLogo = {
  src: string;
  alt: string;
};

const PAYMENT_LOGOS: Record<string, PaymentLogo> = {
  mercadopago: { src: "/mercadopago.jpg", alt: "Mercado Pago" },
  mercado_pago: { src: "/mercadopago.jpg", alt: "Mercado Pago" },
  openpay: { src: "/openpay.png", alt: "OpenPay" },
};

function getPaymentMethodLabel(name?: string | null): string {
  switch (name) {
    case "tarjeta_debito_credito":
      return "Tarjeta Crédito/Débito";
    case "transferencia":
      return "Transferencia";
    case "efectivo_al_recoger":
      return "Efectivo en sucursal";
    case "tarjeta_al_recoger":
      return "Tarjeta Crédito/Débito en sucursal";
    case "efectivo":
      return "Efectivo (OXXO)";
    case "mercadopago":
    case "mercado_pago":
      return "Mercado Pago";
    case "openpay":
      return "OpenPay";
    default:
      return name ?? "—";
  }
}

type ResumenPaymentMethodProps = {
  methodName?: string | null;
};

export default function ResumenPaymentMethod({
  methodName,
}: ResumenPaymentMethodProps) {
  const logo = methodName ? PAYMENT_LOGOS[methodName] : undefined;

  if (logo) {
    return (
      <span className={style.paymentMethodBrand}>
        <ImgWithFallback
          src={logo.src}
          alt={logo.alt}
          loading="lazy"
        />
      </span>
    );
  }

  return <strong>{getPaymentMethodLabel(methodName)}</strong>;
}
