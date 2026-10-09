"use client";

import { useCallback, useRef, useState } from "react";
import useService from "../services/useService";

export interface QuoteCheckoutContext {
  mode: "cart" | "buy_now";
  lines: Array<{
    productId: string;
    quantity: number;
    storeId: number | null;
    /** Precio unitario al generar la cotización (para POS). */
    unitPrice: number;
  }>;
}

export interface QuoteQuota {
  limit: number;
  remaining: number;
  resetAt: string;
}

export interface QuoteSaveResult {
  quota: QuoteQuota;
}

export interface PersistedQuoteFile {
  blob: Blob;
  quoteNumber: string;
  totalAmount: number;
  itemCount: number;
  includeAssemblyService: boolean;
  checkoutContext: QuoteCheckoutContext;
  /** Nombre/tel capturados en el modal (vacío = admin usa cuenta). */
  capturedName?: string;
  capturedPhone?: string;
}

export default function useQuotePersistence() {
  const { requestPost } = useService();
  const savingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingQuote, setPendingQuote] = useState<PersistedQuoteFile | null>(
    null,
  );

  const saveQuote = useCallback(
    async (quote: PersistedQuoteFile) => {
      if (savingRef.current) return false;

      savingRef.current = true;
      setIsSaving(true);
      setPendingQuote(quote);

      const formData = new FormData();
      const fileName = `cotización-${quote.quoteNumber.replace(/^#/, "")}.pdf`;
      formData.append("file", quote.blob, fileName);
      formData.append("quoteNumber", quote.quoteNumber);
      formData.append("totalAmount", String(quote.totalAmount));
      formData.append("itemCount", String(quote.itemCount));
      formData.append(
        "includeAssemblyService",
        String(quote.includeAssemblyService),
      );
      formData.append(
        "checkoutContext",
        JSON.stringify(quote.checkoutContext),
      );
      if (quote.capturedName?.trim()) {
        formData.append("capturedName", quote.capturedName.trim());
      }
      if (quote.capturedPhone?.trim()) {
        formData.append("capturedPhone", quote.capturedPhone.trim());
      }

      try {
        const response = await requestPost(formData, "/cotizaciones", {
          suppressErrorModal: true,
          headers: { "Idempotency-Key": quote.quoteNumber },
        });
        setPendingQuote(null);
        return response.data as QuoteSaveResult;
      } finally {
        savingRef.current = false;
        setIsSaving(false);
      }
    },
    [requestPost],
  );

  return {
    isSaving,
    pendingQuote,
    saveQuote,
    clearPendingQuote: () => setPendingQuote(null),
  };
}
