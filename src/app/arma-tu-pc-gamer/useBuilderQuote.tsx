"use client";

import { pdf } from "@react-pdf/renderer";
import { useRef, useState } from "react";
import CotizacionPDF from "@/app/components/UI/Cotizacion/Cotizacion";
import useQuotePersistence, {
  PersistedQuoteFile,
} from "@/app/hooks/useQuotePersistence";
import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext, type ModalData } from "@/app/services/globalContext";
import { getAuthToken } from "@/app/utils/authStorage";
import { isJwtExpired } from "@/app/utils/jwt.utils";
import { normalizeStoreId } from "@/app/utils/checkoutStorage";
import { validateQuoteContactPhone } from "@/app/utils/quoteWhatsApp";
import { FloatSelect } from "./floatingSelect";
import builderStyles from "./[nivel]/pc-build.module.css";

type QuoteContact = { name: string; phone: string };

const LADA_OPTIONS = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];

function QuoteContactFields({
  onConfirm,
  onCancel,
  confirmLabel = "Continuar",
  cancelLabel = "Cancelar",
}: {
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
}) {
  const [name, setName] = useState("");
  const [lada, setLada] = useState("+52");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const runConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`quote-contact-fields ${builderStyles.quoteContact}`}>
      <p className={builderStyles.quoteContactHint}>
        Opcional. Si dejas vacío, se usarán los datos de tu cuenta en el PDF.
      </p>
      <label className={builderStyles.quoteContactField}>
        Nombre
        <input
          id="quote-contact-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-ignore-confirm="true"
          placeholder="Nombre para la cotización"
          className={builderStyles.quoteContactInput}
          autoFocus
          disabled={busy}
        />
      </label>
      <label className={builderStyles.quoteContactField}>
        Teléfono
        <div className={builderStyles.quoteContactPhone}>
          <FloatSelect
            name="Lada"
            value={lada}
            options={LADA_OPTIONS.map((option) => ({ value: option, label: option }))}
            onChange={setLada}
            buttonClassName={builderStyles.quoteLada}
          />
          <input id="quote-contact-lada" type="hidden" value={lada} />
          <input
            id="quote-contact-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            data-ignore-confirm="true"
            placeholder="Teléfono (10 dígitos)"
            className={builderStyles.quoteContactPhoneInput}
            disabled={busy}
            onChange={(event) => {
              const val = event.target.value;
              if (/^\d*$/.test(val) && val.length <= 10) setPhone(val);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void runConfirm();
              }
            }}
          />
        </div>
      </label>
      <div className={builderStyles.quoteActions}>
        <button
          type="button"
          className={builderStyles.quoteConfirm}
          disabled={busy}
          aria-busy={busy}
          onClick={() => void runConfirm()}
        >
          {busy ? "Generando..." : confirmLabel}
        </button>
        <button
          type="button"
          className={builderStyles.quoteCancel}
          disabled={busy}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}

function readContact(): QuoteContact {
  const name =
    (document.getElementById("quote-contact-name") as HTMLInputElement | null)?.value?.trim() ||
    "";
  const lada =
    (document.getElementById("quote-contact-lada") as HTMLSelectElement | null)?.value?.trim() ||
    "+52";
  const digits =
    (document.getElementById("quote-contact-phone") as HTMLInputElement | null)?.value?.trim() ||
    "";
  return { name, phone: digits ? `${lada} ${digits}` : "" };
}

async function resolveIdentity(overrides: QuoteContact) {
  const accountName =
    `${localStorage.getItem("name") || ""} ${localStorage.getItem("lastname") || ""}`.trim();
  let accountEmail = localStorage.getItem("email") || "";
  try {
    const token = localStorage.getItem("token");
    if (token) {
      const payload = JSON.parse(atob(token.split(".")[1]));
      accountEmail = payload.email || accountEmail;
    }
  } catch {
    // El PDF sigue con el correo guardado en la cuenta.
  }

  if (!overrides.name && !overrides.phone) {
    const { fetchAccountPhoneForQuote } = await import("@/app/utils/quoteAccountPhone");
    return {
      userName: accountName || undefined,
      userEmail: accountEmail || undefined,
      userPhone: (await fetchAccountPhoneForQuote()) || undefined,
    };
  }
  if (overrides.name && !overrides.phone) {
    return { userName: overrides.name, userEmail: undefined, userPhone: undefined };
  }
  if (!overrides.name && overrides.phone) {
    return { userName: undefined, userEmail: undefined, userPhone: overrides.phone };
  }
  return { userName: overrides.name, userEmail: undefined, userPhone: overrides.phone };
}

export default function useBuilderQuote() {
  const { setDataModal } = useTheContext();
  const { saveQuote, clearPendingQuote } = useQuotePersistence();
  const flowRef = useRef(0);
  const [quoting, setQuoting] = useState(false);

  const closeModal = () => {
    setDataModal({
      isOpen: false,
      type: "info",
      title: "",
      message: "",
      children: undefined,
      showActions: true,
      confirmLoading: false,
      confirmLabel: "Aceptar",
      cancelLabel: "Cancelar",
      onClose: () => {},
      onConfirm: () => {},
    });
  };

  const openModal = (
    data: Omit<ModalData, "isOpen" | "onClose" | "onConfirm"> & {
      onClose?: () => void;
      onConfirm?: () => void | Promise<void>;
    },
  ) => {
    const { onClose, onConfirm, ...rest } = data;
    setDataModal({
      showActions: true,
      children: undefined,
      confirmLoading: false,
      confirmLabel: "Aceptar",
      cancelLabel: "Cancelar",
      ...rest,
      isOpen: true,
      replaceCurrent: true,
      onClose: () => {
        if (onClose) onClose();
        else closeModal();
      },
      onConfirm: () => {
        if (onConfirm) return onConfirm();
        closeModal();
      },
    });
  };

  const download = (quote: PersistedQuoteFile) => {
    const url = URL.createObjectURL(quote.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cotización-${quote.quoteNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const startQuote = (products: ProductI[]) => {
    const token = getAuthToken();
    if (!token || isJwtExpired(token)) {
      openModal({
        type: "info",
        title: "Sesión requerida",
        message: "Inicia sesión para generar y guardar una cotización.",
        confirmLabel: "Aceptar",
        cancelLabel: "",
      });
      return;
    }

    const flowId = ++flowRef.current;
    const showRetry = (contact: QuoteContact) => {
      openModal({
        type: "error",
        title: "No se pudo generar la cotización",
        message: "Revisa tu conexión e intenta de nuevo. Se usarán los mismos datos de contacto.",
        confirmLabel: "Reintentar",
        cancelLabel: "Cerrar",
        onConfirm: async () => {
          setDataModal((prev) => ({ ...prev, confirmLoading: true }));
          await generate(contact);
        },
        onClose: () => {
          flowRef.current += 1;
          closeModal();
        },
      });
    };
    const generate = async (contact: QuoteContact): Promise<void> => {
      if (flowRef.current !== flowId) return;
      setQuoting(true);
      try {
        const identity = await resolveIdentity(contact);
        const quoteNumber = String(Date.now());
        const totalAmount = products.reduce(
          (sum, product) => sum + Number(product.price ?? 0) * Number(product.quantity ?? 1),
          0,
        );
        const itemCount = products.reduce(
          (sum, product) => sum + Number(product.quantity ?? 1),
          0,
        );
        const blob = await pdf(
          <CotizacionPDF
            noCotizacion={`#${quoteNumber}`}
            products={products}
            userName={identity.userName}
            userEmail={identity.userEmail}
            userPhone={identity.userPhone}
            includeAssemblyService
          />,
        ).toBlob();
        if (flowRef.current !== flowId) return;
        const quote: PersistedQuoteFile = {
          blob,
          quoteNumber,
          totalAmount: Math.round((totalAmount + Number.EPSILON) * 100) / 100,
          itemCount,
          includeAssemblyService: true,
          checkoutContext: {
            mode: "cart",
            lines: products.map((product) => ({
              productId: String(product.idProduct),
              quantity: Number(product.quantity ?? 1),
              storeId: normalizeStoreId(product.storeId),
              unitPrice: Number(product.price) || 0,
            })),
          },
          capturedName: contact.name,
          capturedPhone: contact.phone,
        };
        const saved = await saveQuote(quote);
        if (flowRef.current !== flowId) return;
        if (!saved) {
          showRetry(contact);
          return;
        }
        download(quote);
        const remaining = saved.quota?.remaining;
        const quotaMessage =
          typeof remaining === "number"
            ? `Descarga completada. Puedes generar ${remaining} cotización${remaining === 1 ? "" : "es"} más con esta misma configuración durante las próximas 24 horas.`
            : "Descarga completada";
        openModal({
          type: "success",
          title: "Cotización",
          message: quotaMessage,
          confirmLabel: "Aceptar",
          cancelLabel: "",
        });
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 429) {
          clearPendingQuote();
          openModal({
            type: "warning",
            title: "Límite de cotizaciones alcanzado",
            message:
              "Ya generaste 3 cotizaciones para esta misma configuración. Podrás volver a generarla dentro de las próximas 24 horas.",
            confirmLabel: "Entendido",
            cancelLabel: "",
          });
          return;
        }
        if (flowRef.current !== flowId) return;
        showRetry(contact);
      } finally {
        setQuoting(false);
      }
    };

    const confirmContact = async () => {
      const contact = readContact();
      const phoneCheck = validateQuoteContactPhone(contact.phone);
      if (!phoneCheck.ok) {
        const dismiss = () => {
          flowRef.current += 1;
          closeModal();
        };
        openModal({
          type: "warning",
          title: "Teléfono incorrecto",
          message: phoneCheck.error,
          showActions: false,
          source: "pc-builder-quote",
          children: (
            <QuoteContactFields
              confirmLabel="Corregir"
              onConfirm={confirmContact}
              onCancel={dismiss}
            />
          ),
          onConfirm: confirmContact,
          onClose: dismiss,
        });
        return;
      }
      await generate(contact);
    };

    const dismiss = () => {
      flowRef.current += 1;
      closeModal();
    };
    openModal({
      type: "info",
      title: "Datos de la cotización",
      message: "Indica nombre y/o teléfono para esta cotización (opcional).",
      showActions: false,
      source: "pc-builder-quote",
      children: (
        <QuoteContactFields
          onConfirm={confirmContact}
          onCancel={dismiss}
        />
      ),
      onConfirm: confirmContact,
      onClose: dismiss,
    });
  };

  return { startQuote, quoting };
}
