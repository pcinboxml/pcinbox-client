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

export type ImportQuoteAlert = {
  type: "success" | "warning" | "error" | "info";
  title: string;
  message: string;
  data?: ImportQuoteResultData;
};

const QUOTE_NUMBER_PATTERN = /^(?:\d{13}|COT-[A-Z0-9-]{8,55})$/;

function normalizeQuoteNumber(raw: string): string {
  return raw.trim().replace(/^#/, "").toUpperCase();
}

type UseImportQuoteToCartOptions = {
  cartHasItems: boolean;
  onImported?: () => void | Promise<void>;
};

export default function useImportQuoteToCart(
  options: UseImportQuoteToCartOptions,
) {
  const { cartHasItems, onImported } = options;
  const { hasToken, setDataModal } = useTheContext();
  const { requestPost } = useService();
  const { refreshCartFromServer } = useCartSync();
  const [quoteInput, setQuoteInputState] = useState("");
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<ImportQuoteAlert | null>(null);
  const [pendingMergeQuote, setPendingMergeQuote] = useState<string | null>(
    null,
  );

  const clearAlert = useCallback(() => {
    setAlert(null);
  }, []);

  const setQuoteInput = useCallback((value: string) => {
    setQuoteInputState(value);
    setAlert(null);
    setPendingMergeQuote(null);
  }, []);

  const showAlert = useCallback((next: ImportQuoteAlert) => {
    setAlert(next);
  }, []);

  const runImport = useCallback(
    async (normalized: string) => {
      setPendingMergeQuote(null);
      setLoading(true);
      setAlert(null);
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
          showAlert({
            type: "success",
            title: "Cotización procesada",
            message: apiMessage || "La cotización se aplicó al carrito.",
          });
          return;
        }

        const hasWarnings = (payload.warnings?.length || 0) > 0;
        const nothing =
          code === "QUOTE_NOTHING_IMPORTED" ||
          (payload.touchedLines === 0 && payload.importedUnits === 0);

        if (nothing) {
          showAlert({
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
          showAlert({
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

        showAlert({
          type: "success",
          title: payload.mergedWithExisting
            ? "Cotización fusionada"
            : "Cotización importada",
          message:
            apiMessage ||
            `Se ${payload.mergedWithExisting ? "fusionaron" : "importaron"} ${payload.touchedLines} línea(s) de ${payload.quoteNumber} (+${payload.importedUnits} uds.).`,
        });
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
          showAlert({
            type: "error",
            title: "Número inválido",
            message:
              apiMessage ||
              "El número de cotización no es válido. Usa el que aparece en el PDF.",
          });
          return;
        }
        if (code === "QUOTE_NOT_FOUND" || status === 404) {
          showAlert({
            type: "error",
            title: "Cotización no encontrada",
            message:
              apiMessage ||
              "No se encontró esa cotización. Verifica el número o genera una nueva.",
          });
          return;
        }
        if (code === "QUOTE_EXPIRED" || status === 410) {
          showAlert({
            type: "error",
            title: "Cotización vencida",
            message:
              apiMessage ||
              "Esta cotización ya venció o fue archivada. Genera una nueva desde la tienda.",
          });
          return;
        }
        if (code === "QUOTE_NO_LINES") {
          showAlert({
            type: "error",
            title: "Sin productos",
            message:
              apiMessage ||
              "Esta cotización no tiene productos para importar. Genera una nueva.",
          });
          return;
        }
        if (code === "QUOTE_ALREADY_IMPORTED" || status === 409) {
          showAlert({
            type: "warning",
            title: "Cotización ya importada",
            message:
              apiMessage ||
              "Esta cotización ya fue importada al carrito. No se puede volver a importar el mismo número.",
          });
          return;
        }

        showAlert({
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
    [onImported, refreshCartFromServer, requestPost, showAlert],
  );

  const cancelPendingMerge = useCallback(() => {
    setPendingMergeQuote(null);
    setAlert(null);
  }, []);

  const confirmPendingMerge = useCallback(async () => {
    if (!pendingMergeQuote) return;
    await runImport(pendingMergeQuote);
  }, [pendingMergeQuote, runImport]);

  const importQuote = useCallback(async () => {
    const authToken = getAuthToken();
    if (!hasToken || !authToken || isJwtExpired(authToken)) {
      openCartAuthRequiredModal(setDataModal, { replaceCurrent: true });
      return;
    }

    const normalized = normalizeQuoteNumber(quoteInput);
    if (!normalized) {
      showAlert({
        type: "warning",
        title: "Falta el número",
        message: "Ingresa el número de cotización.",
      });
      return;
    }
    if (!QUOTE_NUMBER_PATTERN.test(normalized)) {
      showAlert({
        type: "error",
        title: "Número inválido",
        message:
          "El formato no es válido. Usa el número que aparece en tu PDF de cotización.",
      });
      return;
    }

    if (cartHasItems) {
      setPendingMergeQuote(normalized);
      showAlert({
        type: "warning",
        title: "Adjuntar cotización al carrito",
        message:
          "Tu carrito ya tiene productos. Se adjuntarán los de la cotización; si coinciden producto y bodega se sumarán las cantidades (hasta el stock disponible).",
      });
      return;
    }

    await runImport(normalized);
  }, [
    cartHasItems,
    hasToken,
    quoteInput,
    runImport,
    setDataModal,
    showAlert,
  ]);

  return {
    quoteInput,
    setQuoteInput,
    loading,
    importQuote,
    alert,
    clearAlert,
    pendingMergeQuote,
    confirmPendingMerge,
    cancelPendingMerge,
  };
}
