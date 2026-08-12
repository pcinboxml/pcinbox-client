"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { MdAutorenew } from "react-icons/md";
import useService from "@/app/services/useService";

const COUNTRY_CODES = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];

type PhoneNumberFormProps = {
  initialPhone?: string | null;
  onSaved?: (phone: string) => void | Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
  showSuccessMessage?: boolean;
  /** Checkout: sin “Ahora no”, copy de WhatsApp obligatorio. */
  required?: boolean;
};

function splitPhone(value?: string | null) {
  const match = value?.trim().match(/^(\+\d{1,3})\s+(\d{10})$/);
  return {
    countryCode: match?.[1] || "+52",
    number: match?.[2] || "",
  };
}

export default function PhoneNumberForm({
  initialPhone,
  onSaved,
  onCancel,
  autoFocus = false,
  showSuccessMessage = true,
  required = false,
}: PhoneNumberFormProps) {
  const { requestGet, requestPost } = useService();
  const initial = splitPhone(initialPhone);
  const [countryCode, setCountryCode] = useState(initial.countryCode);
  const [number, setNumber] = useState(initial.number);
  const [loading, setLoading] = useState(initialPhone === undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const loadedRef = useRef(false);

  useEffect(() => {
    if (initialPhone !== undefined || loadedRef.current) return;
    loadedRef.current = true;

    const loadPhone = async () => {
      try {
        const response = await requestGet("/user/getPhone", false);
        const parsed = splitPhone(response?.data?.data?.phone);
        setCountryCode(parsed.countryCode);
        setNumber(parsed.number);
      } catch {
        setError("No fue posible consultar tu teléfono.");
      } finally {
        setLoading(false);
      }
    };

    void loadPhone();
  }, [initialPhone, requestGet]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!/^\d{10}$/.test(number)) {
      setError("Ingresa un teléfono de 10 dígitos.");
      return;
    }

    const phone = `${countryCode} ${number}`;
    setSaving(true);

    try {
      const response = await requestPost(
        { phone },
        "/user/updatePhone",
        { suppressErrorModal: true },
      );
      const savedPhone = response?.data?.data?.phone || phone;
      if (showSuccessMessage) {
        setSuccess("Teléfono actualizado correctamente.");
      }
      await onSaved?.(savedPhone);
    } catch (requestError: any) {
      setError(
        requestError?.response?.data?.message ||
          "No fue posible actualizar tu teléfono.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-24 items-center justify-center text-[#bb3d4b]">
        <MdAutorenew size={24} className="the-spinner" aria-label="Cargando teléfono" />
      </div>
    );
  }

  return (
    <form className="flex w-full flex-col gap-4" onSubmit={handleSubmit}>
      <p className="m-0 text-sm leading-relaxed text-gray-600">
        {required
          ? "Para confirmar tu compra necesitamos tu número de WhatsApp. Es obligatorio si aún no lo tienes registrado."
          : "Agrega tu número de WhatsApp para dar seguimiento a tus compras y entregas."}
      </p>

      <div>
        <label
          htmlFor="user-phone"
          className="mb-1.5 block text-sm font-semibold text-gray-700"
        >
          WhatsApp
        </label>
        <div className="flex items-stretch gap-2">
          <select
            aria-label="LADA"
            value={countryCode}
            onChange={(event) => setCountryCode(event.target.value)}
            disabled={saving}
            className="min-h-11 w-24 rounded-lg border border-gray-300 bg-white px-2 text-gray-800 outline-none focus:border-[#bb3d4b] focus:ring-2 focus:ring-[#bb3d4b]/15"
          >
            {COUNTRY_CODES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
          <input
            id="user-phone"
            data-cy="user-phone-input"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="10 dígitos"
            value={number}
            autoFocus={autoFocus}
            disabled={saving}
            onChange={(event) =>
              setNumber(event.target.value.replace(/\D/g, "").slice(0, 10))
            }
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-gray-800 outline-none focus:border-[#bb3d4b] focus:ring-2 focus:ring-[#bb3d4b]/15"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="m-0 text-sm text-red-600">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="m-0 text-sm text-green-700">
          {success}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        {!required && onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="min-h-11 rounded-lg border border-gray-300 bg-white px-4 font-semibold text-gray-600 disabled:opacity-60"
          >
            Ahora no
          </button>
        ) : null}
        <button
          data-cy="save-user-phone"
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-0 bg-[#bb3d4b] px-5 font-bold text-white disabled:opacity-60"
        >
          {saving ? <MdAutorenew size={18} className="the-spinner" /> : null}
          {saving
            ? "Guardando..."
            : required
              ? "Guardar y continuar"
              : "Guardar WhatsApp"}
        </button>
      </div>
    </form>
  );
}
