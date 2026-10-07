"use client";

import { MdAccountBalance, MdCreditCard, MdStore } from "react-icons/md";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";

const GridFormaDePago = () => {
  const optionsPago = [
    // {
    //   id: 1,
    //   value: "tarjeta_debito_credito",
    //   label: " Tarjeta de Débito | Crédito",
    //   icon: <MdCreditCard size={45} style={{ filter: "grayscale(100%)" }} />,
    //   cargoBancario: "166",
    //   color: "var(--app-text-muted)",
    // },

    // {
    //   id: 2,
    //   value: "transferencia",
    //   label: "Transferencia o Deposito bancario",
    //   icon: (
    //     <MdAccountBalance size={40} style={{ filter: "grayscale(100%)" }} />
    //   ),
    //   cargoBancario: "0",
    //   color: "var(--app-brand)",
    // },
    // {
    //   id: 3,
    //   value: "efectivo_al_recoger",
    //   label: "Pago en efectivo al recoger",
    //   subLabel: "(No hay apartado de mercancia)",
    //   icon: <MdStore size={40} style={{ filter: "grayscale(100%)" }} />,
    //   cargoBancario: "166",
    //   color: "var(--app-brand)",
    // },

    // {
    //   id: 4,
    //   value: "tarjeta_al_recoger",
    //   label: "Pago con tarjeta al recoger",
    //   subLabel: "(No hay apartado de mercancia)",
    //   icon: <MdCreditCard size={40} style={{ filter: "grayscale(100%)" }} />,
    //   cargoBancario: "166",
    //   color: "var(--app-text-muted)",
    // },
    // {
    //   id: 5,
    //   value: "efectivo",
    //   label: "OXXO | Pay",
    //   icon: (
    //     <ImgWithFallback
    //       src="/oxxo.png"
    //       style={{
    //         objectFit: "contain",
    //         width: "50px",
    //         height: "50px",
    //       }}
    //     />
    //   ),
    //   cargoBancario: "0",
    //   color: "var(--app-text-muted)",
    // },
    {
      id: 6,
      value: "mercado_pago",
      label:
        "Pagos con tarjeta de crédito a 3 y 6 meses con/sin intereses, o con saldo en cuenta.",
      icon: (
        <ImgWithFallback
          src="/mercadopago.jpg"
          style={{
            objectFit: "contain",
            width: "100px",
            height: "50px",
          }}
        />
      ),
      cargoBancario: "0",
      color: "var(--app-text-muted)",
    },
    {
      id: 7,
      value: "openpay",
      label:
        " Pagos con tarjeta de crédito o débito, efectivo y transferencia (únicamente pago de contado).",
      icon: (
        <ImgWithFallback
          src={"openpay.png"}
          style={{
            objectFit: "contain",
            width: "100px",
            height: "50px",
          }}
          loading="lazy"
        />
      ),
    },
  ];

  const methodsPay = [
    {
      id: 1,
      method: "card",
      form: [
        {
          label: "Nombre del titular:",
          input: "text",
          name: "titular",
        },
        {
          label: "Número de tarjeta (16 digitos):",
          input: "number",
          name: "card",
        },
        {
          label: "Fecha de vencimiento:",
          input: "month",
          name: "dataExpired",
        },
        {
          label: "CVV:",
          input: "number",
          name: "cvv",
        },
      ],
    },
    {
      id: 2,
      method: "transferenciaBancaria",
      form: [
        {
          label: "Nombre completo:",
          input: "text",
          name: "name",
        },
        {
          label: "Correo electrónico:",
          input: "email",
          name: "email",
        },
        {
          label: "Monto transferido:",
          input: "number",
          name: "monto",
        },
        {
          label: "Banco desde el cual se realizo la transferencia:",
          input: "text",
          name: "banco",
        },
        {
          label: "Número de referencia o comprobante:",
          input: "number",
          name: "number",
        },
        {
          label: "comentario (opcional):",
          input: "textarea",
          name: "comentario",
        },
      ],
    },
  ];

  return {
    optionsPago,
    methodsPay,
  };
};

export default GridFormaDePago;
