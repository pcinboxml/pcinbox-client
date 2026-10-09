/**
 * Validación de teléfono capturado en el modal de cotización (nombre/teléfono opcionales para el PDF).
 */

export type QuotePhoneValidation =
  | { ok: true; e164Digits: string; display: string }
  | { ok: false; error: string };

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
      error: "El número completo no es válido.",
    };
  }

  return {
    ok: true,
    e164Digits,
    display: `${lada} ${nationalDigits}`,
  };
}
