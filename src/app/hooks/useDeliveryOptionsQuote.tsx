"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { pdf } from "@react-pdf/renderer";
import CotizacionPDF from "../components/UI/Cotizacion/Cotizacion";
import ProductI from "../interfaces/products/product.interface";
import { AddressI } from "../interfaces/address/address.interface";
import { useTheContext, type ModalData } from "../services/globalContext";
import useQuotePersistence, {
  type PersistedQuoteFile,
} from "./useQuotePersistence";
import useStorage from "../services/useStorage";
import { getAuthToken } from "../utils/authStorage";
import { isJwtExpired } from "../utils/jwt.utils";
import { normalizeStoreId } from "../utils/checkoutStorage";
import {
  buildDeliveryQuoteBreakdown,
  canGenerateAssemblyAuthorizedQuote,
  type DeliveryQuoteBreakdown,
} from "../utils/deliveryQuoteBreakdown";
import { needsAssemblyPassword } from "../utils/assemblyQuote";

type QuoteUiPhase = "idle" | "contact" | "generating" | "result";

const DELIVERY_ASSEMBLY_PWD_INPUT_ID = "delivery-assembly-pwd-input";

type QuoteContactOverrides = {
  name: string;
  phone: string;
};

const LADA_OPTIONS = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];

const QuoteContactFields = ({ onConfirm }: { onConfirm: () => void }) => {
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
          id="delivery-quote-contact-name"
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
            id="delivery-quote-contact-lada"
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
            id="delivery-quote-contact-phone"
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
    </div>
  );
};

const readQuoteContactOverrides = (): QuoteContactOverrides => {
  const nameInput = document.getElementById(
    "delivery-quote-contact-name",
  ) as HTMLInputElement | null;
  const ladaInput = document.getElementById(
    "delivery-quote-contact-lada",
  ) as HTMLSelectElement | null;
  const phoneInput = document.getElementById(
    "delivery-quote-contact-phone",
  ) as HTMLInputElement | null;

  const name = nameInput?.value?.trim() || "";
  const lada = ladaInput?.value?.trim() || "+52";
  const phoneDigits = phoneInput?.value?.trim() || "";
  const phone = phoneDigits ? `${lada} ${phoneDigits}` : "";

  return { name, phone };
};

const resolvePdfClientIdentity = (overrides: QuoteContactOverrides) => {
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
    return {
      userName: accountName || undefined,
      userEmail: accountEmail || undefined,
      userPhone: undefined as string | undefined,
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

const waitForNextPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });

export type DeliveryQuoteInput = {
  products: ProductI[];
  optionEnvio: Record<string, string>;
  seguroEnvio: Record<string, { required?: string; costo?: number }>;
  addressByStore: Record<string, number>;
  costoEnvioProductByZone: Record<string, number>;
  addresses: AddressI[] | null | undefined;
};

export default function useDeliveryOptionsQuote(
  products: ProductI[] | null | undefined = null,
) {
  const { setDataModal, hasToken } = useTheContext();
  const { checkoutMode } = useStorage();
  const { isSaving, saveQuote, clearPendingQuote } = useQuotePersistence();

  const [isGeneratingQuote, setIsGeneratingQuote] = useState(false);
  const [awaitingContact, setAwaitingContact] = useState(false);
  const [assemblyPasswordError, setAssemblyPasswordError] = useState<
    string | null
  >(null);

  const quoteFlowIdRef = useRef(0);
  const quotePhaseRef = useRef<QuoteUiPhase>("idle");
  const generatingQuoteRef = useRef(false);

  const canGenerateQuote = useMemo(
    () => canGenerateAssemblyAuthorizedQuote(),
    // Re-evalúa con token/sesión en cliente
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasToken],
  );

  const showAssemblyPasswordField = useMemo(
    () => Boolean(needsAssemblyPassword(products)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, hasToken, canGenerateQuote],
  );

  const isQuoteBusy = () =>
    quotePhaseRef.current !== "idle" ||
    generatingQuoteRef.current ||
    isSaving;

  const beginQuoteFlow = () => {
    quoteFlowIdRef.current += 1;
    return quoteFlowIdRef.current;
  };

  const isActiveQuoteFlow = (flowId: number) =>
    quoteFlowIdRef.current === flowId;

  const setQuotePhase = (phase: QuoteUiPhase) => {
    quotePhaseRef.current = phase;
    setAwaitingContact(phase === "contact");
  };

  const isQuotePhase = (phase: QuoteUiPhase) =>
    quotePhaseRef.current === phase;

  const closeOwnedModal = () => {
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

  const openQuoteModal = (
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
  };

  const cancelQuoteFlow = () => {
    quoteFlowIdRef.current += 1;
    generatingQuoteRef.current = false;
    setIsGeneratingQuote(false);
    setQuotePhase("idle");
    closeOwnedModal();
  };

  const dismissQuoteResult = () => {
    setQuotePhase("idle");
    closeOwnedModal();
  };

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
          message: `Ya generaste 3 cotizaciones para esta misma configuración. Podrás volver a generarla ${resetLabel}.`,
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
    input: DeliveryQuoteInput,
    breakdown: DeliveryQuoteBreakdown,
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
        resolvePdfClientIdentity(contactOverrides);
      const quoteNumber = String(new Date().getTime());
      const productsArray = input.products;
      const itemCount = productsArray.reduce(
        (total, product) => total + Number(product.quantity ?? 1),
        0,
      );

      const blob = await pdf(
        <CotizacionPDF
          noCotizacion={`#${quoteNumber}`}
          products={productsArray}
          userName={userName}
          userEmail={userEmail}
          userPhone={userPhone}
          includeAssemblyService={includeAssemblyService}
          deliveryBreakdown={breakdown}
        />,
      ).toBlob();

      if (!isActiveQuoteFlow(flowId)) return;

      await persistAndDownloadQuote(
        {
          blob,
          quoteNumber,
          totalAmount: breakdown.grandTotal,
          itemCount,
          includeAssemblyService,
          checkoutContext: {
            mode: checkoutMode === "buy_now" ? "buy_now" : "cart",
            lines: productsArray.map((product) => ({
              productId: String(product.idProduct),
              quantity: Number(product.quantity ?? 1),
              storeId: normalizeStoreId(product.storeId),
            })),
          },
        },
        flowId,
      );
    } catch (error) {
      console.error("No se pudo generar la cotización de entrega", error);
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

  const readInlineAssemblyPassword = () => {
    const input = document.getElementById(
      DELIVERY_ASSEMBLY_PWD_INPUT_ID,
    ) as HTMLInputElement | null;
    return input?.value?.trim() || "";
  };

  const resolveAssemblyInclude = (assemblyPassword: string) => {
    const pwd = readInlineAssemblyPassword();
    if (pwd === assemblyPassword) {
      setAssemblyPasswordError(null);
      return true;
    }
    if (pwd) {
      setAssemblyPasswordError(
        "Contraseña incorrecta. La cotización se generará sin ensamble.",
      );
    } else {
      setAssemblyPasswordError(null);
    }
    return false;
  };

  const handleGenerateDeliveryQuote = useCallback(
    (input: DeliveryQuoteInput) => {
      if (!canGenerateQuote || !input.products.length || isQuoteBusy()) {
        return;
      }

      const authToken = getAuthToken();
      if (!authToken || isJwtExpired(authToken)) {
        openQuoteModal("result", {
          type: "info",
          title: "Sesión requerida",
          message: "Inicia sesión para generar y guardar una cotización.",
          showActions: true,
          confirmLabel: "Aceptar",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      const breakdown = buildDeliveryQuoteBreakdown(input);
      const incompleteMethod = breakdown.lines.some(
        (line) => !line.shippingMethod,
      );
      if (incompleteMethod || breakdown.lines.length === 0) {
        openQuoteModal("result", {
          type: "warning",
          title: "Faltan opciones de entrega",
          message:
            "Selecciona el método de entrega de cada grupo antes de generar la cotización.",
          confirmLabel: "Entendido",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      const missingInsurance = breakdown.lines.some(
        (line) =>
          (line.shippingMethod === "paqueteexpress" ||
            line.shippingMethod === "estafeta") &&
          line.insuranceRequired === null,
      );
      if (missingInsurance) {
        openQuoteModal("result", {
          type: "warning",
          title: "Seguro de envío faltante",
          message:
            "Indica si deseas seguro de envío en cada grupo con Paquete Express o Estafeta.",
          confirmLabel: "Entendido",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      const missingAddress = breakdown.lines.some((line) => {
        const needsAddress =
          line.shippingMethod === "paqueteexpress" ||
          line.shippingMethod === "estafeta" ||
          line.shippingMethod === "envioLeon";
        return needsAddress && !line.addressLabel;
      });
      if (missingAddress) {
        openQuoteModal("result", {
          type: "warning",
          title: "Domicilio faltante",
          message:
            "Selecciona un domicilio para cada grupo que requiere envío a domicilio.",
          confirmLabel: "Entendido",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      const missingCustomShippingCost = breakdown.lines.some(
        (line) =>
          line.shippingMethod === "envioLeon" &&
          input.costoEnvioProductByZone[line.groupKey] === undefined,
      );
      if (missingCustomShippingCost) {
        openQuoteModal("result", {
          type: "warning",
          title: "Costo de envío pendiente",
          message:
            "Espera a que se calcule el costo del envío personalizado o verifica la cobertura del domicilio.",
          confirmLabel: "Entendido",
          cancelLabel: "",
          onConfirm: dismissQuoteResult,
          onClose: dismissQuoteResult,
        });
        return;
      }

      const flowId = beginQuoteFlow();

      const handleConfirm = () => {
        if (!isActiveQuoteFlow(flowId) || !isQuotePhase("contact")) {
          return;
        }

        const overrides = readQuoteContactOverrides();
        setQuotePhase("generating");
        closeOwnedModal();

        void (async () => {
          await waitForNextPaint();
          if (!isActiveQuoteFlow(flowId)) return;

          const assemblyPassword = needsAssemblyPassword(input.products);
          const includeAssembly = assemblyPassword
            ? resolveAssemblyInclude(assemblyPassword)
            : false;

          await buildPdf(
            input,
            breakdown,
            flowId,
            overrides,
            includeAssembly,
          );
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
        children: <QuoteContactFields onConfirm={handleConfirm} />,
        onConfirm: handleConfirm,
        onClose: () => {
          cancelQuoteFlow();
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canGenerateQuote, checkoutMode, hasToken, isSaving],
  );

  return {
    canGenerateQuote,
    loadingCotizacion: isGeneratingQuote || isSaving || awaitingContact,
    handleGenerateDeliveryQuote,
    showAssemblyPasswordField,
    assemblyPasswordError,
    assemblyPasswordInputId: DELIVERY_ASSEMBLY_PWD_INPUT_ID,
  };
}
