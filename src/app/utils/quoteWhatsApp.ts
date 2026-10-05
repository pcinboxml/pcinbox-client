/**
 * WhatsApp para cotizaciones: validar teléfono y compartir el PDF.
 * - Preferido: Web Share API con el archivo PDF (adjunto real).
 * - Fallback: wa.me con texto (no puede adjuntar archivos).
 * No se puede verificar desde el browser si el número tiene WhatsApp.
 */

export type QuotePhoneValidation =
  | { ok: true; e164Digits: string; display: string }
  | { ok: false; error: string };

export type QuoteWhatsAppShareResult = {
  mode: "shared" | "wa_me" | "skipped";
  opened: boolean;
  message: string;
};

/** Extrae lada (+NN) y dígitos nacionales de un string tipo "+52 4771234567". */
export function parseQuotePhoneParts(phone: string): {
  lada: string;
  nationalDigits: string;
} {
  const raw = String(phone || "").trim();
  if (!raw) return { lada: "", nationalDigits: "" };

  const plusMatch = raw.match(/^(\+\d{1,3})\s*(.*)$/);
  if (plusMatch) {
    return {
      lada: plusMatch[1],
      nationalDigits: plusMatch[2].replace(/\D/g, ""),
    };
  }

  return { lada: "", nationalDigits: raw.replace(/\D/g, "") };
}

/**
 * Valida teléfono capturado en el modal de cotización.
 * Vacío = ok (opcional). Si hay dígitos, exige 10 nacionales y lada válida.
 */
export function validateQuoteContactPhone(
  phone: string | null | undefined,
): QuotePhoneValidation | { ok: true; e164Digits: null; display: "" } {
  const raw = String(phone || "").trim();
  if (!raw) {
    return { ok: true, e164Digits: null, display: "" };
  }

  const { lada, nationalDigits } = parseQuotePhoneParts(raw);

  if (!lada || !/^\+\d{1,3}$/.test(lada)) {
    return {
      ok: false,
      error:
        "Selecciona una lada válida e ingresa un teléfono de 10 dígitos.",
    };
  }

  if (!nationalDigits) {
    return {
      ok: false,
      error: "Ingresa el número de teléfono (10 dígitos) o déjalo vacío.",
    };
  }

  if (nationalDigits.length !== 10) {
    return {
      ok: false,
      error:
        "El teléfono debe tener exactamente 10 dígitos. Corrige el número o déjalo vacío.",
    };
  }

  if (!/^\d{10}$/.test(nationalDigits)) {
    return {
      ok: false,
      error: "El teléfono solo puede contener dígitos.",
    };
  }

  const e164Digits = `${lada.replace(/\D/g, "")}${nationalDigits}`;

  if (e164Digits.length < 11 || e164Digits.length > 15) {
    return {
      ok: false,
      error: "El número completo no es válido para WhatsApp.",
    };
  }

  return {
    ok: true,
    e164Digits,
    display: `${lada} ${nationalDigits}`,
  };
}

function buildQuoteShareText(quoteNumber: string): string {
  const cleanNumber = String(quoteNumber || "").replace(/^#/, "");
  return `Hola, te comparto la cotización #${cleanNumber} de PCinBOX.`;
}

export function buildWhatsAppQuoteUrl(
  e164Digits: string,
  quoteNumber: string,
): string {
  const text = [
    buildQuoteShareText(quoteNumber),
    "Adjunto el PDF que se descargó en tu dispositivo.",
  ].join(" ");

  return `https://wa.me/${e164Digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Abre WhatsApp en una pestaña nueva. Devuelve false si el navegador bloqueó el popup.
 */
export function openWhatsAppQuoteTab(
  e164Digits: string,
  quoteNumber: string,
): { opened: boolean; url: string } {
  const url = buildWhatsAppQuoteUrl(e164Digits, quoteNumber);
  const win = window.open(url, "_blank", "noopener,noreferrer");
  return { opened: Boolean(win), url };
}

export const WHATSAPP_QUOTE_SUCCESS_HINT =
  "Se abrió WhatsApp con el número capturado. Adjunta el PDF descargado y envía. Si el número no existe, es incorrecto o no tiene WhatsApp, la app de WhatsApp te lo indicará.";

const WHATSAPP_QUOTE_SHARED_HINT =
  "Se abrió el menú para compartir el PDF de la cotización. Elige WhatsApp o WhatsApp Web para enviarlo con el archivo adjunto. Si el número no tiene WhatsApp, la app te lo indicará.";

/**
 * Intenta compartir el PDF generado (adjunto real) vía Web Share.
 * Si el navegador no lo soporta, abre wa.me con el número (solo texto).
 */
export async function shareQuotePdfViaWhatsApp(options: {
  blob: Blob;
  quoteNumber: string;
  e164Digits: string;
}): Promise<QuoteWhatsAppShareResult> {
  const cleanNumber = String(options.quoteNumber || "").replace(/^#/, "");
  const fileName = `cotizacion-${cleanNumber}.pdf`;
  const file = new File([options.blob], fileName, { type: "application/pdf" });
  const shareData: ShareData = {
    files: [file],
    title: `Cotización #${cleanNumber}`,
    text: buildQuoteShareText(options.quoteNumber),
  };

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare(shareData);

  if (canShareFiles) {
    try {
      await navigator.share(shareData);
      return {
        mode: "shared",
        opened: true,
        message: ` ${WHATSAPP_QUOTE_SHARED_HINT}`,
      };
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "AbortError") {
        return {
          mode: "skipped",
          opened: false,
          message:
            " No se compartió el PDF (acción cancelada). El archivo ya se descargó; puedes enviarlo manualmente por WhatsApp.",
        };
      }
      // Si share falla por otra razón, cae a wa.me.
    }
  }

  const { opened } = openWhatsAppQuoteTab(
    options.e164Digits,
    options.quoteNumber,
  );

  return {
    mode: "wa_me",
    opened,
    message: opened
      ? ` ${WHATSAPP_QUOTE_SUCCESS_HINT}`
      : " No se pudo abrir WhatsApp automáticamente (el navegador bloqueó la ventana). Abre WhatsApp manualmente con el número capturado y adjunta el PDF descargado.",
  };
}
