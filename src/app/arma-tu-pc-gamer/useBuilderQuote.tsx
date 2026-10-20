"use client";

import { pdf } from "@react-pdf/renderer";
import { useRef, useState } from "react";
import CotizacionPDF from "@/app/components/UI/Cotizacion/Cotizacion";
import AssemblyPasswordInput from "@/app/components/checkout/AssemblyPasswordInput";
import useQuotePersistence, {
  PersistedQuoteFile,
} from "@/app/hooks/useQuotePersistence";
import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext, type ModalData } from "@/app/services/globalContext";
import { needsAssemblyPassword } from "@/app/utils/assemblyQuote";
import { getAuthToken } from "@/app/utils/authStorage";
import { isJwtExpired } from "@/app/utils/jwt.utils";
import { normalizeStoreId } from "@/app/utils/checkoutStorage";
import { validateQuoteContactPhone } from "@/app/utils/quoteWhatsApp";

type QuoteContact = { name: string; phone: string };

const LADA_OPTIONS = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];

function QuoteContactFields({ onConfirm }: { onConfirm: () => void }) {
  const [name, setName] = useState("");
  const [lada, setLada] = useState("+52");
  const [phone, setPhone] = useState("");

  return (
    <div className="mt-3 flex w-full flex-col gap-3 text-left">
      <p className="m-0 text-sm text-[var(--app-text-muted)]">
        Opcional. Si dejas vacío, se usarán los datos de tu cuenta en el PDF.
      </p>
      <label className="flex flex-col gap-1 text-sm text-[var(--app-text)]">
        Nombre
        <input
          id="quote-contact-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-ignore-confirm="true"
          placeholder="Nombre para la cotización"
          className="w-full rounded border border-[var(--app-border-strong)] bg-[var(--app-input-bg)] p-2 text-[var(--app-text)] outline-none focus:border-[var(--app-brand)]"
          autoFocus
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-[var(--app-text)]">
        Teléfono
        <div className="flex items-stretch">
          <select
            id="quote-contact-lada"
            value={lada}
            onChange={(event) => setLada(event.target.value)}
            data-ignore-confirm="true"
            className="w-[90px] shrink-0 rounded-l border border-r-0 border-[var(--app-border-strong)] bg-[var(--app-input-bg)] p-2 text-[var(--app-text)] outline-none"
          >
            {LADA_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <input
            id="quote-contact-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            data-ignore-confirm="true"
            placeholder="Teléfono (10 dígitos)"
            className="w-full rounded-r border border-[var(--app-border-strong)] bg-[var(--app-input-bg)] p-2 text-[var(--app-text)] outline-none focus:border-[var(--app-brand)]"
            onChange={(event) => {
              const val = event.target.value;
              if (/^\d*$/.test(val) && val.length <= 10) setPhone(val);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onConfirm();
              }
            }}
          />
        </div>
      </label>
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

function readAssemblyPassword(): string {
  return (
    (document.getElementById("assembly-pwd-input") as HTMLInputElement | null)?.value?.trim() ||
    ""
  );
}

export default function useBuilderQuote() {
  const { dataCategories, setDataModal } = useTheContext();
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
    data: Omit<ModalData, "isOpen"> & { onClose?: () => void; onConfirm?: () => void },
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
      onClose: () => {
        if (onClose) onClose();
        else closeModal();
      },
      onConfirm: () => {
        if (onConfirm) onConfirm();
        else closeModal();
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
    const generate = async (contact: QuoteContact, includeAssembly: boolean, assemblyNote: string) => {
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
            includeAssemblyService={includeAssembly}
          />,
        ).toBlob();
        if (flowRef.current !== flowId) return;
        const quote: PersistedQuoteFile = {
          blob,
          quoteNumber,
          totalAmount: Math.round((totalAmount + Number.EPSILON) * 100) / 100,
          itemCount,
          includeAssemblyService: includeAssembly,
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
        if (!saved || flowRef.current !== flowId) return;
        download(quote);
        const remaining = saved.quota?.remaining;
        const quotaMessage =
          typeof remaining === "number"
            ? `Descarga completada. Puedes generar ${remaining} cotización${remaining === 1 ? "" : "es"} más con esta misma configuración durante las próximas 24 horas.`
            : "Descarga completada";
        openModal({
          type: "success",
          title: "Cotización",
          message: assemblyNote ? `${assemblyNote} ${quotaMessage}` : quotaMessage,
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
        openModal({
          type: "error",
          title: "Error",
          message: "Ocurrió un error al intentar generar el archivo, intenta de nuevo",
          confirmLabel: "Aceptar",
          cancelLabel: "",
        });
      } finally {
        setQuoting(false);
      }
    };

    const confirmContact = () => {
      const contact = readContact();
      const expected = needsAssemblyPassword(products, dataCategories);
      const typed = readAssemblyPassword();
      const includeAssembly = Boolean(expected) && typed === expected;
      const assemblyNote =
        expected && typed && !includeAssembly
          ? "Contraseña incorrecta. La cotización se generará sin ensamble."
          : "";
      const phoneCheck = validateQuoteContactPhone(contact.phone);
      if (!phoneCheck.ok) {
        openModal({
          type: "warning",
          title: "Teléfono incorrecto",
          message: phoneCheck.error,
          confirmLabel: "Corregir",
          cancelLabel: "Cancelar",
          children: <QuoteContactFields onConfirm={confirmContact} />,
          onConfirm: confirmContact,
          onClose: () => {
            flowRef.current += 1;
            closeModal();
          },
        });
        return;
      }
      closeModal();
      void generate(contact, includeAssembly, assemblyNote);
    };

    const showAssembly = Boolean(needsAssemblyPassword(products, dataCategories));
    openModal({
      type: "info",
      title: "Datos de la cotización",
      message: "Indica nombre y/o teléfono para esta cotización (opcional).",
      confirmLabel: "Continuar",
      cancelLabel: "Cancelar",
      children: (
        <>
          <QuoteContactFields onConfirm={confirmContact} />
          {showAssembly ? <AssemblyPasswordInput /> : null}
        </>
      ),
      onConfirm: confirmContact,
      onClose: () => {
        flowRef.current += 1;
        closeModal();
      },
    });
  };

  return { startQuote, quoting };
}
