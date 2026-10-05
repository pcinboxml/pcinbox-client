"use client";

import { useCallback, useRef, useState } from "react";
import { pdf } from "@react-pdf/renderer";
import CotizacionPDF from "../components/UI/Cotizacion/Cotizacion";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext, type ModalData } from "../services/globalContext";
import useQuotePersistence, {
  type PersistedQuoteFile,
} from "./useQuotePersistence";
import { getAuthToken } from "../utils/authStorage";
import { isJwtExpired } from "../utils/jwt.utils";
import { normalizeStoreId } from "../utils/checkoutStorage";
import { openCartAuthRequiredModal } from "../utils/branchSelectorModal";
import { needsAssemblyPassword } from "../utils/assemblyQuote";
import AssemblyPasswordInput from "../components/checkout/AssemblyPasswordInput";

type QuoteUiPhase = "idle" | "contact" | "generating" | "result";

type QuoteContactOverrides = {
  name: string;
  phone: string;
};

const LADA_OPTIONS = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];
const NAME_ID = "cart-quote-contact-name";
const LADA_ID = "cart-quote-contact-lada";
const PHONE_ID = "cart-quote-contact-phone";
const ASSEMBLY_PWD_ID = "cart-assembly-pwd-input";
export const ORDENES_ASSEMBLY_PWD_ID = "ordenes-assembly-pwd-input";

const QuoteContactFields = ({
  onConfirm,
  showAssemblyPassword,
}: {
  onConfirm: () => void;
  showAssemblyPassword?: boolean;
}) => {
  const [name, setName] = useState("");
  const [lada, setLada] = useState("+52");
  const [phone, setPhone] = useState("");

  return (
    <div className="mt-3 flex w-full flex-col gap-3 text-left">
      <p className="m-0 text-sm text-gray-500">
        Opcional. Si dejas vacío, se usarán los datos de tu cuenta. Si solo
        llenas uno, ese será el único dato de cliente en el PDF.
      </p>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        Nombre
        <input
          id={NAME_ID}
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-ignore-confirm="true"
          placeholder="Nombre para la cotización"
          className="w-full rounded border border-gray-300 p-2 text-black outline-none focus:border-blue-500"
          autoFocus
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        Teléfono
        <div className="flex items-stretch">
          <select
            id={LADA_ID}
            value={lada}
            onChange={(event) => setLada(event.target.value)}
            data-ignore-confirm="true"
            className="w-[90px] shrink-0 rounded-l border border-r-0 border-gray-300 bg-gray-50 p-2 text-black outline-none"
          >
            {LADA_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <input
            id={PHONE_ID}
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            data-ignore-confirm="true"
            placeholder="Teléfono (10 dígitos)"
            className="w-full rounded-r border border-gray-300 p-2 text-black outline-none focus:border-blue-500"
            onChange={(event) => {
              const val = event.target.value;
              if (/^\d*$/.test(val) && val.length <= 10) {
                setPhone(val);
              }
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
      {showAssemblyPassword ? (
        <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
          <p className="m-0 mb-2 text-sm text-teal-900">
            Esta cotización puede incluir servicio de ensamble. Ingresa la
            contraseña si aplica.
          </p>
          <AssemblyPasswordInput
            inputId={ASSEMBLY_PWD_ID}
            onConfirm={onConfirm}
          />
        </div>
      ) : null}
    </div>
  );
};

const readQuoteContactOverrides = (): QuoteContactOverrides => {
  const nameInput = document.getElementById(NAME_ID) as HTMLInputElement | null;
  const ladaInput = document.getElementById(LADA_ID) as HTMLSelectElement | null;
  const phoneInput = document.getElementById(
    PHONE_ID,
  ) as HTMLInputElement | null;

  const name = nameInput?.value?.trim() || "";
  const lada = ladaInput?.value?.trim() || "+52";
  const phoneDigits = phoneInput?.value?.trim() || "";
  const phone = phoneDigits ? `${lada} ${phoneDigits}` : "";

  return { name, phone };
};

const resolvePdfClientIdentity = async (overrides: QuoteContactOverrides) => {
  const accountName =
    typeof localStorage !== "undefined"
      ? `${localStorage.getItem("name") || ""} ${localStorage.getItem("lastname") || ""}`.trim()
      : "";

  let accountEmail = "";
  try {
    const token =
      typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      const payloadBase64 = token.split(".")[1];
      const decodedPayload = atob(payloadBase64);
      const payload = JSON.parse(decodedPayload);
      accountEmail = payload.email || "";
    }
  } catch {
    /* ignore */
  }
  if (!accountEmail && typeof localStorage !== "undefined") {
    accountEmail = localStorage.getItem("email") || "";
  }

  const hasName = Boolean(overrides.name);
  const hasPhone = Boolean(overrides.phone);

  if (!hasName && !hasPhone) {
    const { fetchAccountPhoneForQuote } = await import(
      "@/app/utils/quoteAccountPhone"
    );
    const accountPhone = await fetchAccountPhoneForQuote();
    return {
      userName: accountName || undefined,
      userEmail: accountEmail || undefined,
      userPhone: accountPhone || undefined,
    };
  }

  if (hasName && !hasPhone) {
    return {
      userName: overrides.name,
      userEmail: undefined,
      userPhone: undefined,
    };
  }

  if (!hasName && hasPhone) {
    return {
      userName: undefined,
      userEmail: undefined,
      userPhone: overrides.phone,
    };
  }

  return {
    userName: overrides.name,
    userEmail: undefined,
    userPhone: overrides.phone,
  };
};

/**
 * Genera cotización PDF desde el carrito (modal /ordenes).
 * Cualquier usuario logueado puede generar.
 */
export default function useGenerateCartQuote() {
  const { hasToken, setDataModal, setDataNotification, dataCategories } =
    useTheContext();
  const { saveQuote, clearPendingQuote, isSaving } = useQuotePersistence();
  const [isGeneratingQuote, setIsGeneratingQuote] = useState(false);
  const [quotePhase, setQuotePhase] = useState<QuoteUiPhase>("idle");
  const quoteFlowIdRef = useRef(0);
  const generatingQuoteRef = useRef(false);

  const isActiveQuoteFlow = (flowId: number) =>
    quoteFlowIdRef.current === flowId;

  const isQuotePhase = (phase: QuoteUiPhase) => quotePhase === phase;

  const closeOwnedModal = useCallback(() => {
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      children: undefined,
      confirmLoading: false,
    }));
  }, [setDataModal]);

  const openQuoteModal = useCallback(
    (
      phase: QuoteUiPhase,
      data: Omit<ModalData, "isOpen" | "onClose" | "onConfirm"> & {
        onClose?: () => void;
        onConfirm?: () => void | Promise<void>;
      },
    ) => {
      if (isQuotePhase("contact") && phase !== "contact") {
        return;
      }

      const { onClose: userOnClose, onConfirm: userOnConfirm, ...rest } = data;
      setQuotePhase(phase);

      setDataModal({
        showActions: true,
        children: undefined,
        confirmLoading: false,
        confirmLabel: "Aceptar",
        cancelLabel: "Cancelar",
        ...rest,
        isOpen: true,
        onClose: () => {
          if (userOnClose) {
            userOnClose();
            return;
          }
          setQuotePhase("idle");
          closeOwnedModal();
        },
        onConfirm: async () => {
          if (userOnConfirm) {
            await userOnConfirm();
            return;
          }
          setQuotePhase("idle");
          closeOwnedModal();
        },
      });
    },
    [closeOwnedModal, quotePhase, setDataModal],
  );

  const cancelQuoteFlow = useCallback(() => {
    quoteFlowIdRef.current += 1;
    generatingQuoteRef.current = false;
    setIsGeneratingQuote(false);
    setQuotePhase("idle");
    closeOwnedModal();
  }, [closeOwnedModal]);

  const dismissQuoteResult = useCallback(() => {
    setQuotePhase("idle");
    closeOwnedModal();
  }, [closeOwnedModal]);

  const downloadQuote = (quote: PersistedQuoteFile) => {
    const url = URL.createObjectURL(quote.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cotización-${quote.quoteNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const persistAndDownloadQuote = async (
    quote: PersistedQuoteFile,
    flowId: number,
  ) => {
    if (!isActiveQuoteFlow(flowId)) return;

    try {
      const saved = await saveQuote(quote);
      if (!saved || !isActiveQuoteFlow(flowId)) return;

      downloadQuote(quote);
      const remaining = saved.quota?.remaining;

      openQuoteModal("result", {
        type: "success",
        title: "Cotización",
        message:
          typeof remaining === "number"
            ? `Descarga completada. Puedes generar ${remaining} cotización${
                remaining === 1 ? "" : "es"
              } más con esta misma configuración durante las próximas 24 horas.`
            : "Descarga completada",
        confirmLabel: "Aceptar",
        cancelLabel: "",
        onConfirm: dismissQuoteResult,
        onClose: dismissQuoteResult,
      });
    } catch (error) {
      if (!isActiveQuoteFlow(flowId)) return;

      const quoteError = error as {
        response?: {
          status?: number;
          data?: { quota?: { resetAt?: string } };
        };
      };
      if (quoteError.response?.status === 429) {
        clearPendingQuote();
        const resetAt = quoteError.response.data?.quota?.resetAt;
        const resetDate = resetAt ? new Date(resetAt) : null;
        const resetLabel =
          resetDate && !Number.isNaN(resetDate.getTime())
            ? resetDate.toLocaleString("es-MX", {
                dateStyle: "medium",
                timeStyle: "short",
              })
            : "dentro de las próximas 24 horas";

        openQuoteModal("result", {
          type: "warning",
          title: "Límite de cotizaciones alcanzado",
          message: `Ya generaste 3 cotizaciones para esta misma configuración. Podrás volver a generarla ${resetLabel}. También puedes modificar productos, cantidades o bodega.`,
          confirmLabel: "Entendido",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      openQuoteModal("result", {
        type: "error",
        title: "No se pudo guardar la cotización",
        message:
          "La cotización no se descargó. Puedes reintentar guardarla sin generar un PDF nuevo.",
        confirmLabel: "Reintentar",
        cancelLabel: "Cerrar",
        onConfirm: async () => {
          if (!isActiveQuoteFlow(flowId)) return;
          setDataModal((prev) => ({ ...prev, confirmLoading: true }));
          await persistAndDownloadQuote(quote, flowId);
        },
        onClose: dismissQuoteResult,
      });
    }
  };

  const buildPdf = async (
    products: ProductI[],
    flowId: number,
    contactOverrides: QuoteContactOverrides,
    includeAssemblyService: boolean,
  ) => {
    if (!isActiveQuoteFlow(flowId) || generatingQuoteRef.current) return;

    setQuotePhase("generating");
    generatingQuoteRef.current = true;
    setIsGeneratingQuote(true);

    try {
      const { userName, userEmail, userPhone } =
        await resolvePdfClientIdentity(contactOverrides);

      const quoteNumber = String(new Date().getTime());
      const totalAmount = products.reduce(
        (total, product) =>
          total + Number(product.price ?? 0) * Number(product.quantity ?? 1),
        0,
      );
      const itemCount = products.reduce(
        (total, product) => total + Number(product.quantity ?? 1),
        0,
      );

      const blob = await pdf(
        <CotizacionPDF
          noCotizacion={`#${quoteNumber}`}
          products={products}
          userName={userName}
          userEmail={userEmail}
          userPhone={userPhone}
          includeAssemblyService={includeAssemblyService}
        />,
      ).toBlob();

      if (!isActiveQuoteFlow(flowId)) return;

      await persistAndDownloadQuote(
        {
          blob,
          quoteNumber,
          totalAmount: Math.round((totalAmount + Number.EPSILON) * 100) / 100,
          itemCount,
          includeAssemblyService,
          checkoutContext: {
            mode: "cart",
            lines: products.map((product) => ({
              productId: String(product.idProduct),
              quantity: Number(product.quantity ?? 1),
              storeId: normalizeStoreId(product.storeId),
            })),
          },
        },
        flowId,
      );
    } catch (error) {
      console.error("No se pudo generar la cotización", error);
      if (!isActiveQuoteFlow(flowId)) return;

      openQuoteModal("result", {
        type: "error",
        title: "Error",
        message:
          "Ocurrió un error al intentar generar el archivo, intenta de nuevo",
        confirmLabel: "Aceptar",
        cancelLabel: "",
        onConfirm: dismissQuoteResult,
        onClose: dismissQuoteResult,
      });
    } finally {
      generatingQuoteRef.current = false;
      setIsGeneratingQuote(false);
    }
  };

  const readAssemblyPasswordInput = () => {
    for (const id of [ORDENES_ASSEMBLY_PWD_ID, ASSEMBLY_PWD_ID]) {
      const input = document.getElementById(id) as HTMLInputElement | null;
      const value = input?.value?.trim() || "";
      if (value) return value;
    }
    return "";
  };

  const resolveAssemblyInclude = (expectedPassword: string): boolean => {
    const pwd = readAssemblyPasswordInput();
    if (pwd === expectedPassword) return true;
    if (pwd) {
      setDataNotification({
        open: true,
        type: "warning",
        message:
          "Contraseña incorrecta. La cotización se generará sin ensamble.",
        handleClose: () =>
          setDataNotification((prev) => ({ ...prev, open: false })),
      });
    }
    return false;
  };

  const needsAssemblyPasswordFor = useCallback(
    (products: ProductI[] | null | undefined) =>
      needsAssemblyPassword(products, dataCategories),
    [dataCategories],
  );

  const handleGenerateCotizacion = useCallback(
    async (products: ProductI[] | null | undefined) => {
      const list = Array.isArray(products) ? products.filter(Boolean) : [];
      if (list.length === 0) {
        openQuoteModal("result", {
          type: "warning",
          title: "Carrito vacío",
          message: "Agrega productos al carrito para generar una cotización.",
          confirmLabel: "Aceptar",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      const authToken = getAuthToken();
      if (!hasToken || !authToken || isJwtExpired(authToken)) {
        openCartAuthRequiredModal(setDataModal, { replaceCurrent: true });
        return;
      }

      if (isGeneratingQuote || isSaving || quotePhase === "contact") {
        return;
      }

      const flowId = ++quoteFlowIdRef.current;
      const expectedAssemblyPassword = needsAssemblyPassword(
        list,
        dataCategories,
      );
      const showAssemblyPassword = Boolean(expectedAssemblyPassword);

      const handleConfirm = () => {
        const overrides = readQuoteContactOverrides();
        const includeAssembly = expectedAssemblyPassword
          ? resolveAssemblyInclude(expectedAssemblyPassword)
          : false;

        void (async () => {
          setQuotePhase("generating");
          closeOwnedModal();
          await buildPdf(list, flowId, overrides, includeAssembly);
        })();
      };

      openQuoteModal("contact", {
        type: "info",
        title: "Datos de la cotización",
        message:
          "Indica nombre y/o teléfono para esta cotización (opcional).",
        showActions: true,
        confirmLabel: "Continuar",
        cancelLabel: "Cancelar",
        children: (
          <QuoteContactFields
            onConfirm={handleConfirm}
            showAssemblyPassword={showAssemblyPassword}
          />
        ),
        onConfirm: handleConfirm,
        onClose: () => {
          cancelQuoteFlow();
        },
      });
    },
    [
      cancelQuoteFlow,
      closeOwnedModal,
      dataCategories,
      dismissQuoteResult,
      hasToken,
      isGeneratingQuote,
      isSaving,
      openQuoteModal,
      quotePhase,
      setDataModal,
    ],
  );

  return {
    loadingCotizacion: isGeneratingQuote || isSaving,
    handleGenerateCotizacion,
    needsAssemblyPasswordFor,
    ordenesAssemblyPasswordInputId: ORDENES_ASSEMBLY_PWD_ID,
  };
}
