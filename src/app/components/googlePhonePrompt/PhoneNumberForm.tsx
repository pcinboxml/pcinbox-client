"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { MdAutorenew } from "react-icons/md";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import styles from "./phoneNumberForm.module.css";
import {
  FieldError,
  focusFirstInvalidField,
} from "@/app/utils/formFieldValidation";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "@/app/hooks/useBeforeUnloadGuard";

const COUNTRY_CODES = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];

type PhoneNumberFormProps = {
  /** Solo para prefijar lada al editar; nunca el número completo desde API. */
  initialPhoneMasked?: string | null;
  initialHasPhone?: boolean;
  onSaved?: (phoneMasked: string) => void | Promise<void>;
  onCancel?: () => void | Promise<void>;
  autoFocus?: boolean;
  showSuccessMessage?: boolean;
  /** Checkout: sin “Ahora no”, copy de WhatsApp obligatorio. */
  required?: boolean;
  /** Layout integrado a /perfil (mejor responsive). */
  variant?: "default" | "embedded";
};

function splitMaskedPhone(value?: string | null) {
  const match = value?.trim().match(/^(\+\d{1,3})\s+/);
  return {
    countryCode: match?.[1] || "+52",
  };
}

export default function PhoneNumberForm({
  initialPhoneMasked,
  initialHasPhone,
  onSaved,
  onCancel,
  autoFocus = false,
  showSuccessMessage = true,
  required = false,
  variant = "default",
}: PhoneNumberFormProps) {
  const { requestGet, requestPost } = useService();
  const { setDataModal } = useTheContext();
  const shouldFetch = initialHasPhone === undefined && initialPhoneMasked === undefined;

  const [countryCode, setCountryCode] = useState(
    splitMaskedPhone(initialPhoneMasked).countryCode,
  );
  const [number, setNumber] = useState("");
  const [phoneMasked, setPhoneMasked] = useState<string | null>(
    initialPhoneMasked?.trim() || null,
  );
  const [hasPhone, setHasPhone] = useState<boolean>(Boolean(initialHasPhone));
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(shouldFetch);
  const [saving, setSaving] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const loadedRef = useRef(false);
  const savingRef = useRef(false);
  const cancelingRef = useRef(false);

  const busy = saving || canceling;
  const isEmbedded = variant === "embedded";
  const showMaskedView = isEmbedded && hasPhone && Boolean(phoneMasked) && !editing;

  useBeforeUnloadGuard(busy);

  useEffect(() => {
    if (!shouldFetch || loadedRef.current) return;
    loadedRef.current = true;

    const loadPhone = async () => {
      try {
        const response = await requestGet("/user/getPhone", false);
        const data = response?.data?.data || {};
        const masked =
          typeof data.phoneMasked === "string" ? data.phoneMasked.trim() : null;
        const exists = Boolean(data.hasPhone);
        setHasPhone(exists);
        setPhoneMasked(exists ? masked : null);
        setCountryCode(splitMaskedPhone(masked).countryCode);
        setNumber("");
      } catch {
        setError("No fue posible consultar tu teléfono.");
      } finally {
        setLoading(false);
      }
    };

    void loadPhone();
  }, [shouldFetch, requestGet]);

  const closeModal = () =>
    setDataModal((previous) => ({
      ...previous,
      isOpen: false,
    }));

  const requestEditPhone = () => {
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Cambiar número de WhatsApp",
      message:
        "Ya tienes un número registrado. Si lo cambias, se usará el nuevo para seguimiento de compras y entregas. ¿Deseas continuar?",
      showActions: true,
      confirmLabel: "Sí, editar",
      cancelLabel: "Cancelar",
      onClose: closeModal,
      onConfirm: () => {
        closeModal();
        setEditing(true);
        setError("");
        setSuccess("");
        setNumber("");
        setCountryCode(splitMaskedPhone(phoneMasked).countryCode || "+52");
      },
    });
  };

  const cancelEdit = () => {
    setEditing(false);
    setNumber("");
    setCountryCode(splitMaskedPhone(phoneMasked).countryCode || "+52");
    setError("");
    setSuccess("");
  };

  const handleCancel = async () => {
    if (!onCancel || cancelingRef.current || savingRef.current) return;
    cancelingRef.current = true;
    setCanceling(true);
    try {
      await onCancel();
    } finally {
      cancelingRef.current = false;
      setCanceling(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (savingRef.current || cancelingRef.current) return;
    if (!/^\d{10}$/.test(number)) {
      setError("Ingresa un teléfono de 10 dígitos.");
      setSuccess("");
      focusFirstInvalidField(["user-phone"]);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    setSuccess("");
    setDataModal((prev) =>
      prev.isOpen ? { ...prev, preventClose: true } : prev,
    );

    const phone = `${countryCode} ${number}`;

    try {
      const response = await requestPost(
        { phone },
        "/user/updatePhone",
        { suppressErrorModal: true },
      );
      const data = response?.data?.data || {};
      const masked =
        typeof data.phoneMasked === "string"
          ? data.phoneMasked.trim()
          : `${countryCode} ******${number.slice(-4)}`;
      const savedPhone =
        typeof data.phone === "string" && data.phone.trim()
          ? data.phone.trim()
          : phone;

      setHasPhone(true);
      setPhoneMasked(masked);
      setNumber("");
      setEditing(false);
      setCountryCode(splitMaskedPhone(masked).countryCode);

      try {
        const { rememberAccountPhone } = await import(
          "@/app/utils/quoteAccountPhone"
        );
        rememberAccountPhone(savedPhone);
      } catch {
        // ignore
      }

      if (showSuccessMessage) {
        setSuccess("Teléfono actualizado correctamente.");
      }
      await onSaved?.(masked);
    } catch (requestError: any) {
      setError(
        requestError?.response?.data?.message ||
          "No fue posible actualizar tu teléfono.",
      );
      setDataModal((prev) =>
        prev.isOpen ? { ...prev, preventClose: false } : prev,
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <MdAutorenew
          size={24}
          className="the-spinner"
          aria-label="Cargando teléfono"
        />
      </div>
    );
  }

  if (showMaskedView) {
    return (
      <div
        className={`${styles.form} ${styles.embedded} ${styles.maskedWrap}`}
      >
        <p className={styles.intro}>
          Este es tu WhatsApp registrado. Por seguridad no mostramos el número
          completo.
        </p>

        <div className={styles.field}>
          <span className={styles.label}>WhatsApp</span>
          <div className={styles.maskedValue} aria-label="Teléfono enmascarado">
            {phoneMasked}
          </div>
        </div>

        {success ? (
          <p role="status" className={styles.success}>
            {success}
          </p>
        ) : null}

        <div className={styles.actions}>
          <button
            type="button"
            data-cy="change-user-phone"
            className={styles.btnSecondary}
            onClick={requestEditPhone}
          >
            Cambiar número
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className={`${styles.form} ${isEmbedded ? styles.embedded : `${styles.inModal} app-modal-split`}`}
      onSubmit={handleSubmit}
    >
      <div className={isEmbedded ? undefined : styles.scrollBody}>
      <p className={styles.intro}>
        {required
          ? "Para confirmar tu compra necesitamos tu número de WhatsApp. Es obligatorio si aún no lo tienes registrado."
          : isEmbedded && hasPhone
            ? "Ingresa el nuevo número de WhatsApp (10 dígitos)."
            : "Agrega tu número de WhatsApp para dar seguimiento a tus compras y entregas."}
      </p>

      <div className={styles.field}>
        <label htmlFor="user-phone" className={styles.label}>
          WhatsApp
        </label>
        <div className={styles.phoneRow}>
          <select
            aria-label="LADA"
            value={countryCode}
            onChange={(event) => setCountryCode(event.target.value)}
            disabled={busy}
            className={styles.lada}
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
            autoFocus={autoFocus || (isEmbedded && editing)}
            disabled={busy}
            onChange={(event) => {
              setNumber(event.target.value.replace(/\D/g, "").slice(0, 10));
              setError("");
            }}
            className={`${styles.input} ${error ? styles.inputError : ""}`}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? "user-phone-error" : undefined}
          />
        </div>
      </div>

      {error ? (
        <FieldError id="user-phone-error" message={error} />
      ) : null}
      {success ? (
        <p role="status" className={styles.success}>
          {success}
        </p>
      ) : null}
      </div>

      <div className={`${styles.actions} ${isEmbedded ? "" : "app-modal-actions"}`}>
        {isEmbedded && hasPhone && editing ? (
          <button
            type="button"
            onClick={cancelEdit}
            disabled={busy}
            className={styles.btnSecondary}
          >
            Cancelar
          </button>
        ) : null}
        {!required && onCancel ? (
          <button
            type="button"
            onClick={() => {
              void handleCancel();
            }}
            disabled={busy}
            aria-busy={canceling}
            className={styles.btnSecondary}
          >
            <LoadingButtonContent loading={canceling} spinnerSize={18}>
              Ahora no
            </LoadingButtonContent>
          </button>
        ) : null}
        <button
          data-cy="save-user-phone"
          type="submit"
          disabled={busy}
          aria-busy={saving}
          className={`${styles.btnPrimary} ${saving ? styles.btnBusy : ""}`}
        >
          <LoadingButtonContent loading={saving} spinnerSize={18}>
            {required
              ? "Guardar y continuar"
              : hasPhone
                ? "Guardar nuevo número"
                : "Guardar WhatsApp"}
          </LoadingButtonContent>
        </button>
      </div>
    </form>
  );
}
