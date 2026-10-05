"use client";

import { useCallback, useState } from "react";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useCartSync from "./useCartSync";
import { bumpCartMutationEpoch } from "../utils/cartSyncBus";
import { invalidateCartFetchCache } from "../utils/cartFetchCache";
import { openCartAuthRequiredModal } from "../utils/branchSelectorModal";
import { getAuthToken } from "../utils/authStorage";
import { isJwtExpired } from "../utils/jwt.utils";

export type ImportQuoteResultData = {
  quoteNumber: string;
  mergedWithExisting: boolean;
  touchedLines: number;
  importedUnits: number;
  skipped: {
    inactive: string[];
    noStock: string[];
    missing: string[];
    branch: string[];
  };
  adjusted: string[];
  warnings: string[];
};

const QUOTE_NUMBER_PATTERN = /^(?:\d{13}|COT-[A-Z0-9-]{8,55})$/;

function normalizeQuoteNumber(raw: string): string {
  return raw.trim().replace(/^#/, "").toUpperCase();
}

function WarningSections({ data }: { data: ImportQuoteResultData }) {
  const sections = [
    { title: "Inactivos (no importados)", items: data.skipped.inactive },
    { title: "Sin stock (no importados)", items: data.skipped.noStock },
    { title: "Fuera de catálogo", items: data.skipped.missing },
    { title: "Bodega / sucursal", items: data.skipped.branch },
    { title: "Cantidad ajustada por stock", items: data.adjusted },
  ].filter((s) => s.items.length > 0);

  if (sections.length === 0) return null;

  return (
    <div className="mt-3 flex w-full flex-col gap-3 text-left text-sm">
      {sections.map((section) => (
        <div key={section.title}>
          <p className="m-0 mb-1 font-semibold text-gray-800">{section.title}</p>
          <ul className="m-0 list-disc pl-5 text-gray-600">
            {section.items.map((item) => (
              <li key={`${section.title}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

type UseImportQuoteToCartOptions = {
  cartHasItems: boolean;
  onImported?: () => void | Promise<void>;
};

export default function useImportQuoteToCart(
  options: UseImportQuoteToCartOptions,
) {
  const { cartHasItems, onImported } = options;
  const { hasToken, setDataModal, setDataNotification } = useTheContext();
  const { requestPost } = useService();
  const { refreshCartFromServer } = useCartSync();
  const [quoteInput, setQuoteInput] = useState("");
  const [loading, setLoading] = useState(false);

  const closeModal = useCallback(() => {
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      children: undefined,
      confirmLoading: false,
    }));
  }, [setDataModal]);

  const showToast = useCallback(
    (message: string, type: "success" | "info" | "warning" | "error" = "info") => {
      setDataNotification({
        open: true,
        type,
        message,
        handleClose: () =>
          setDataNotification((prev) => ({
            ...prev,
            open: false,
          })),
      });
    },
    [setDataNotification],
  );

  const showResultModal = useCallback(
    (opts: {
      type: "success" | "warning" | "error" | "info";
      title: string;
      message: string;
      data?: ImportQuoteResultData;
    }) => {
      setDataModal({
        isOpen: true,
        type: opts.type,
        title: opts.title,
        message: opts.message,
        showActions: true,
        confirmLabel: "Aceptar",
        cancelLabel: "",
        children: opts.data ? <WarningSections data={opts.data} /> : undefined,
        onClose: closeModal,
        onConfirm: closeModal,
      });
    },
    [closeModal, setDataModal],
  );

  const runImport = useCallback(
    async (normalized: string) => {
      setLoading(true);
      try {
        const res = await requestPost(
          { quoteNumber: normalized },
          "/cart/importFromQuote",
          { suppressErrorModal: true },
        );
        const payload = res?.data?.data as ImportQuoteResultData | undefined;
        const code = String(res?.data?.code || "");
        const apiMessage = String(res?.data?.message || "").trim();

        bumpCartMutationEpoch();
        invalidateCartFetchCache();
        await refreshCartFromServer({ force: true });
        if (onImported) await onImported();

        if (!payload) {
          showToast(apiMessage || "Cotización procesada", "success");
          return;
        }

        const hasWarnings = (payload.warnings?.length || 0) > 0;
        const nothing =
          code === "QUOTE_NOTHING_IMPORTED" ||
          (payload.touchedLines === 0 && payload.importedUnits === 0);

        if (nothing) {
          showResultModal({
            type: "warning",
            title: "Nada importado de la cotización",
            message:
              apiMessage ||
              "Ningún producto pudo importarse. Se conservó tu carrito actual.",
            data: payload,
          });
          return;
        }

        if (hasWarnings) {
          showResultModal({
            type: "warning",
            title: payload.mergedWithExisting
              ? "Cotización fusionada con avisos"
              : "Cotización importada con avisos",
            message:
              apiMessage ||
              `Se ${payload.mergedWithExisting ? "fusionaron" : "importaron"} ${payload.touchedLines} línea(s) (+${payload.importedUnits} uds.). Revisa el detalle:`,
            data: payload,
          });
          return;
        }

        showResultModal({
          type: "success",
          title: payload.mergedWithExisting
            ? "Cotización fusionada"
            : "Cotización importada",
          message:
            apiMessage ||
            `Se ${payload.mergedWithExisting ? "fusionaron" : "importaron"} ${payload.touchedLines} línea(s) de ${payload.quoteNumber} (+${payload.importedUnits} uds.).`,
        });
        showToast(
          `Cotización ${payload.quoteNumber} aplicada al carrito`,
          "success",
        );
      } catch (error: any) {
        const status = error?.response?.status;
        const code = String(error?.response?.data?.code || "");
        const apiMessage = String(
          error?.response?.data?.message || "",
        ).trim();

        if (status === 401) {
          return;
        }
        if (code === "QUOTE_INVALID" || status === 400) {
          showResultModal({
            type: "error",
            title: "Número inválido",
            message:
              apiMessage ||
              "El número de cotización no es válido. Usa el que aparece en el PDF.",
          });
          return;
        }
        if (code === "QUOTE_NOT_FOUND" || status === 404) {
          showResultModal({
            type: "error",
            title: "Cotización no encontrada",
            message:
              apiMessage ||
              "No se encontró esa cotización. Verifica el número o genera una nueva.",
          });
          return;
        }
        if (code === "QUOTE_EXPIRED" || status === 410) {
          showResultModal({
            type: "error",
            title: "Cotización vencida",
            message:
              apiMessage ||
              "Esta cotización ya venció o fue archivada. Genera una nueva desde la tienda.",
          });
          return;
        }
        if (code === "QUOTE_NO_LINES") {
          showResultModal({
            type: "error",
            title: "Sin productos",
            message:
              apiMessage ||
              "Esta cotización no tiene productos para importar. Genera una nueva.",
          });
          return;
        }

        showResultModal({
          type: "error",
          title: "No se pudo importar",
          message:
            apiMessage ||
            "Revisa tu conexión e intenta de nuevo en un momento.",
        });
      } finally {
        setLoading(false);
      }
    },
    [
      onImported,
      refreshCartFromServer,
      requestPost,
      showResultModal,
      showToast,
    ],
  );

  const importQuote = useCallback(async () => {
    const authToken = getAuthToken();
    if (!hasToken || !authToken || isJwtExpired(authToken)) {
      openCartAuthRequiredModal(setDataModal, { replaceCurrent: true });
      return;
    }

    const normalized = normalizeQuoteNumber(quoteInput);
    if (!normalized) {
      showToast("Ingresa el número de cotización", "warning");
      return;
    }
    if (!QUOTE_NUMBER_PATTERN.test(normalized)) {
      showResultModal({
        type: "error",
        title: "Número inválido",
        message:
          "El formato no es válido. Usa el número que aparece en tu PDF de cotización.",
      });
      return;
    }

    if (cartHasItems) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Adjuntar cotización al carrito",
        message:
          "Tu carrito ya tiene productos. Se adjuntarán los de la cotización; si coinciden producto y bodega se sumarán las cantidades (hasta el stock disponible).",
        showActions: true,
        confirmLabel: "Adjuntar",
        cancelLabel: "Cancelar",
        onClose: closeModal,
        onConfirm: async () => {
          closeModal();
          await runImport(normalized);
        },
      });
      return;
    }

    await runImport(normalized);
  }, [
    cartHasItems,
    closeModal,
    hasToken,
    quoteInput,
    runImport,
    setDataModal,
    showResultModal,
    showToast,
  ]);

  return {
    quoteInput,
    setQuoteInput,
    loading,
    importQuote,
  };
}
