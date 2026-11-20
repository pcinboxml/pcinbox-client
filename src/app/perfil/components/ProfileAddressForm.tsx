"use client";

import {
  ChangeEvent,
  FormEvent,
  SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { AddressI } from "@/app/interfaces/address/address.interface";
import { DataSendI } from "@/app/interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "@/app/interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import LoadingButtonContent from "@/app/components/loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "@/app/hooks/useBeforeUnloadGuard";
import {
  FieldError,
  isBlankValue,
  showFieldErrors,
} from "@/app/utils/formFieldValidation";
import { notifyAddressesChanged } from "@/app/utils/addressesSync";
import styles from "../perfil.module.css";

type AddressFieldKey =
  | "street"
  | "noExt"
  | "codePostal"
  | "cologne"
  | "state"
  | "city"
  | "phone1"
  | "phone2";

type Props = {
  initial?: AddressI | null;
  onSuccess: () => void;
};

const emptyAddress = (): DataSendI => ({
  street: "",
  noExt: "",
  noInt: "",
  codePostal: 0,
  cologne: "",
  state: "",
  city: "",
  phone1: "",
  phone2: "",
  country: "México",
});

const addressFromRecord = (address: AddressI): DataSendI => ({
  street: address.street || "",
  noExt: address.noExt || "",
  noInt: address.noInt || "",
  codePostal: Number(address.postalCode || 0),
  cologne: address.cologne || "",
  state: address.state || "",
  city: address.city || "",
  phone1: address.phone1 || "",
  phone2: address.phone2 || "",
  country: address.country || "México",
});

const LADA_OPTIONS = [
  "+52",
  "+1",
  "+34",
  "+54",
  "+57",
  "+56",
  "+51",
  "+58",
] as const;

function getLadaAndNum(phone: string | undefined | null): {
  lada: string;
  num: string;
} {
  const raw = String(phone ?? "").trim();
  if (!raw) return { lada: "+52", num: "" };
  const ladaMatch = raw.match(/^(\+\d{1,3})/);
  if (ladaMatch) {
    return {
      lada: ladaMatch[1],
      num: raw.slice(ladaMatch[1].length).replace(/\D/g, ""),
    };
  }
  return { lada: "+52", num: raw.replace(/\D/g, "") };
}

export default function ProfileAddressForm({ initial, onSuccess }: Props) {
  const { requestPost } = useService();
  const { setDataModal, setDataUserAddress } = useTheContext();
  const isEdit = Boolean(initial?.idAddress);

  const [dataAddress, setDataAddress] = useState<DataSendI>(() =>
    initial ? addressFromRecord(initial) : emptyAddress(),
  );
  const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<AddressFieldKey, string>>
  >({});
  const [loading, setLoading] = useState(false);
  const [loadingPostal, setLoadingPostal] = useState(false);
  const savingRef = useRef(false);
  const postalLookupIdRef = useRef(0);

  useBeforeUnloadGuard(loading);

  const closeForm = () => {
    if (loading) return;
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      preventClose: false,
      children: undefined,
    }));
  };

  const lookupPostal = async (digits: string) => {
    const lookupId = ++postalLookupIdRef.current;
    setLoadingPostal(true);
    try {
      const resp = await requestPost(
        { postalCode: digits },
        "/geonames/getAddressWithPostalCode",
        { suppressErrorModal: true },
      );
      if (lookupId !== postalLookupIdRef.current) return;
      if (resp?.status === 200) {
        const list = Array.isArray(resp?.data?.data?.postalcodes)
          ? resp.data.data.postalcodes
          : [];
        setPostalCodes(list);
        if (list.length > 0) {
          setDataAddress((prev) => ({
            ...prev,
            state: list[0]?.adminName1 || prev.state,
            city: list[0]?.adminName3 || list[0]?.adminName2 || prev.city,
          }));
        }
      } else {
        setPostalCodes([]);
      }
    } catch {
      if (lookupId !== postalLookupIdRef.current) return;
      setPostalCodes([]);
    } finally {
      if (lookupId === postalLookupIdRef.current) setLoadingPostal(false);
    }
  };

  useEffect(() => {
    const digits = String(dataAddress.codePostal || "").replace(/\D/g, "");
    if (digits.length === 5) void lookupPostal(digits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOnChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    if (name === "codePostal") {
      const digits = value.replace(/\D/g, "").slice(0, 5);
      setDataAddress((prev) => ({
        ...prev,
        codePostal: digits === "" ? 0 : Number(digits),
      }));
      setFieldErrors((prev) => {
        if (!prev.codePostal) return prev;
        const next = { ...prev };
        delete next.codePostal;
        return next;
      });
      if (digits.length === 5) void lookupPostal(digits);
      else {
        postalLookupIdRef.current += 1;
        setLoadingPostal(false);
        setPostalCodes([]);
      }
      return;
    }

    setDataAddress((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      const key = name as AddressFieldKey;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleOnSelect = (event: SyntheticEvent<HTMLSelectElement, Event>) => {
    const { name, value } = event.currentTarget;
    const first = postalCodes[0];
    setDataAddress((prev) => ({
      ...prev,
      cologne: name === "cologne" ? value : prev.cologne,
      state: first?.adminName1 || prev.state,
      city: first?.adminName3 || first?.adminName2 || prev.city,
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[name as AddressFieldKey];
      delete next.state;
      delete next.city;
      return next;
    });
  };

  const handlePhonePartChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    field: "phone1" | "phone2",
  ) => {
    const { name, value } = event.target;
    const current = getLadaAndNum(dataAddress[field]);

    if (name === "lada") {
      setDataAddress((prev) => ({
        ...prev,
        [field]: `${value}${current.num}`,
      }));
      return;
    }

    const cleanNum = value.replace(/\D/g, "").slice(0, 10);
    setDataAddress((prev) => ({
      ...prev,
      [field]: `${current.lada}${cleanNum}`,
    }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current || loading) return;

    let finalAddress = { ...dataAddress };
    if (!finalAddress.country?.trim()) {
      finalAddress.country = "México";
    }
    if (finalAddress.phone2 && getLadaAndNum(finalAddress.phone2).num.length === 0) {
      finalAddress.phone2 = "";
    }

    const errors: Partial<Record<AddressFieldKey, string>> = {};
    const postal = String(finalAddress.codePostal ?? "").replace(/\D/g, "");
    const phone1Digits = getLadaAndNum(finalAddress.phone1).num;
    const phone2Digits = getLadaAndNum(finalAddress.phone2).num;

    if (isBlankValue(finalAddress.street)) errors.street = "Ingresa la calle.";
    if (isBlankValue(finalAddress.noExt)) errors.noExt = "Ingresa el número exterior.";
    if (postal.length !== 5) errors.codePostal = "Ingresa un código postal de 5 dígitos.";
    if (isBlankValue(finalAddress.cologne)) errors.cologne = "Selecciona una colonia.";
    if (isBlankValue(finalAddress.state)) errors.state = "Selecciona un estado.";
    if (isBlankValue(finalAddress.city)) errors.city = "Selecciona una ciudad.";
    if (phone1Digits.length !== 10) {
      errors.phone1 = "Ingresa un teléfono de 10 dígitos.";
    }
    if (phone2Digits.length > 0 && phone2Digits.length !== 10) {
      errors.phone2 = "Ingresa un teléfono de 10 dígitos o déjalo vacío.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setFieldErrors, [
        "street",
        "noExt",
        "codePostal",
        "cologne",
        "state",
        "city",
        "phone1",
        "phone2",
      ], {
        codePostal: "modal-shipping-cp",
        cologne: "modal-shipping-cologne",
        state: "modal-shipping-state",
        city: "modal-shipping-city",
        phone1: "modal-phone1",
        phone2: "modal-phone2",
      });
      return;
    }

    savingRef.current = true;
    setLoading(true);
    setDataModal((prev) => ({
      ...prev,
      preventClose: true,
      onClose: () => {},
    }));

    try {
      const payload = isEdit
        ? { ...finalAddress, idAddress: initial!.idAddress }
        : finalAddress;
      const endpoint = isEdit
        ? "/address/updatedAddress"
        : "/address/registerAddress";
      const resp = await requestPost(payload, endpoint, {
        suppressErrorModal: true,
      });

      savingRef.current = false;
      setLoading(false);

      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        preventClose: false,
        children: undefined,
      }));

      queueMicrotask(() => {
        if (resp?.status === 200) {
          const list = resp?.data?.data?.data;
          if (Array.isArray(list)) {
            setDataUserAddress(list);
          }
          notifyAddressesChanged({
            reason: isEdit ? "update" : "create",
            idAddress: isEdit ? Number(initial?.idAddress) : undefined,
          });
          onSuccess();
          setDataModal({
            isOpen: true,
            type: "success",
            title: "Correcto",
            message: isEdit
              ? "Dirección actualizada correctamente"
              : "Dirección registrada correctamente",
            showActions: true,
            children: undefined,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } else {
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message: "No se pudo guardar la dirección",
            showActions: true,
            children: undefined,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        }
      });
    } catch (error: any) {
      savingRef.current = false;
      setLoading(false);
      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        preventClose: false,
        children: undefined,
      }));
      queueMicrotask(() => {
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Error",
          message:
            error?.response?.data?.message || "No se pudo guardar la dirección",
          showActions: true,
          children: undefined,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      });
    }
  };

  const p1 = getLadaAndNum(dataAddress.phone1);
  const p2 = getLadaAndNum(dataAddress.phone2);

  return (
    <div className="profile-address-modal app-modal-split">
      <form
        id="profile-address-form"
        className={`${styles.modalForm} app-modal-scroll`}
        onSubmit={onSubmit}
      >
        <div className={`${styles.modalField} ${styles.modalFieldSpan2}`}>
          <label className={styles.modalLabel} htmlFor="modal-street">
            Calle
          </label>
          <input
            id="modal-street"
            name="street"
            className={`${styles.modalControl} ${fieldErrors.street ? styles.invalid : ""}`}
            value={dataAddress.street}
            onChange={handleOnChange}
            placeholder="Nombre de la calle"
          />
          <FieldError id="modal-street-error" message={fieldErrors.street} />
        </div>

        <div className={styles.modalFieldRow}>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-noExt">
              Número exterior
            </label>
            <input
              id="modal-noExt"
              name="noExt"
              className={`${styles.modalControl} ${fieldErrors.noExt ? styles.invalid : ""}`}
              value={dataAddress.noExt}
              onChange={handleOnChange}
              placeholder="Ej. 310"
            />
            <FieldError id="modal-noExt-error" message={fieldErrors.noExt} />
          </div>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-noInt">
              Interior{" "}
              <span className={styles.modalLabelHint}>(opcional)</span>
            </label>
            <input
              id="modal-noInt"
              name="noInt"
              className={styles.modalControl}
              value={dataAddress.noInt}
              onChange={handleOnChange}
              placeholder="Ej. 4B"
            />
          </div>
        </div>

        <div className={styles.modalFieldRow}>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-shipping-cp">
              Código postal
            </label>
            <input
              id="modal-shipping-cp"
              name="codePostal"
              inputMode="numeric"
              maxLength={5}
              className={`${styles.modalControl} ${fieldErrors.codePostal ? styles.invalid : ""}`}
              value={dataAddress.codePostal === 0 ? "" : dataAddress.codePostal}
              onChange={handleOnChange}
              disabled={loadingPostal}
              placeholder="5 dígitos"
            />
            {loadingPostal ? (
              <span className={styles.modalHint}>Consultando…</span>
            ) : null}
            <FieldError
              id="modal-shipping-cp-error"
              message={fieldErrors.codePostal}
            />
          </div>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-shipping-cologne">
              Colonia
            </label>
            <select
              id="modal-shipping-cologne"
              name="cologne"
              className={`${styles.modalControl} ${fieldErrors.cologne ? styles.invalid : ""}`}
              disabled={postalCodes.length === 0}
              value={dataAddress.cologne ?? ""}
              onChange={handleOnSelect}
            >
              <option value="">Selecciona colonia</option>
              {dataAddress.cologne &&
              !postalCodes.some((p) => p.placeName === dataAddress.cologne) ? (
                <option value={dataAddress.cologne}>{dataAddress.cologne}</option>
              ) : null}
              {postalCodes.map((p) => (
                <option key={p.placeName} value={p.placeName}>
                  {p.placeName}
                </option>
              ))}
            </select>
            <FieldError
              id="modal-shipping-cologne-error"
              message={fieldErrors.cologne}
            />
          </div>
        </div>

        <div className={styles.modalFieldRow}>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-shipping-state">
              Estado
            </label>
            <select
              id="modal-shipping-state"
              name="state"
              className={`${styles.modalControl} ${fieldErrors.state ? styles.invalid : ""}`}
              disabled={postalCodes.length === 0}
              value={dataAddress.state ?? ""}
              onChange={handleOnSelect}
            >
              {postalCodes.length > 0 ? (
                <option value={postalCodes[0].adminName1}>
                  {postalCodes[0].adminName1}
                </option>
              ) : (
                <option value="">Selecciona estado</option>
              )}
            </select>
            <FieldError
              id="modal-shipping-state-error"
              message={fieldErrors.state}
            />
          </div>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-shipping-city">
              Ciudad
            </label>
            <select
              id="modal-shipping-city"
              name="city"
              className={`${styles.modalControl} ${fieldErrors.city ? styles.invalid : ""}`}
              disabled={postalCodes.length === 0}
              value={dataAddress.city ?? ""}
              onChange={handleOnSelect}
            >
              {postalCodes.length > 0 ? (
                <option
                  value={
                    postalCodes[0]?.adminName3 || postalCodes[0]?.adminName2
                  }
                >
                  {postalCodes[0]?.adminName3 || postalCodes[0]?.adminName2}
                </option>
              ) : (
                <option value="">Selecciona ciudad</option>
              )}
            </select>
            <FieldError
              id="modal-shipping-city-error"
              message={fieldErrors.city}
            />
          </div>
        </div>

        <div className={`${styles.modalField} ${styles.modalPhoneField}`}>
          <label className={styles.modalLabel} htmlFor="modal-phone1">
            Teléfono 1
          </label>
          <div className={styles.modalPhoneGroup}>
            <select
              name="lada"
              aria-label="Lada teléfono 1"
              className={styles.modalLadaSelect}
              value={p1.lada}
              onChange={(e) => handlePhonePartChange(e, "phone1")}
              disabled={loading}
            >
              {LADA_OPTIONS.map((lada) => (
                <option key={lada} value={lada}>
                  {lada}
                </option>
              ))}
            </select>
            <input
              id="modal-phone1"
              name="num"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              className={`${styles.modalPhoneInput} ${fieldErrors.phone1 ? styles.invalid : ""}`}
              value={p1.num}
              onChange={(e) => handlePhonePartChange(e, "phone1")}
              placeholder="10 dígitos"
              aria-invalid={Boolean(fieldErrors.phone1) || undefined}
              aria-describedby={
                fieldErrors.phone1 ? "modal-phone1-error" : undefined
              }
            />
          </div>
          <FieldError id="modal-phone1-error" message={fieldErrors.phone1} />
        </div>

        <div className={`${styles.modalField} ${styles.modalPhoneField}`}>
          <label className={styles.modalLabel} htmlFor="modal-phone2">
            Teléfono 2{" "}
            <span className={styles.modalLabelHint}>(opcional)</span>
          </label>
          <div className={styles.modalPhoneGroup}>
            <select
              name="lada"
              aria-label="Lada teléfono 2"
              className={styles.modalLadaSelect}
              value={p2.lada}
              onChange={(e) => handlePhonePartChange(e, "phone2")}
              disabled={loading}
            >
              {LADA_OPTIONS.map((lada) => (
                <option key={lada} value={lada}>
                  {lada}
                </option>
              ))}
            </select>
            <input
              id="modal-phone2"
              name="num"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              className={`${styles.modalPhoneInput} ${fieldErrors.phone2 ? styles.invalid : ""}`}
              value={p2.num}
              onChange={(e) => handlePhonePartChange(e, "phone2")}
              placeholder="Opcional"
              aria-invalid={Boolean(fieldErrors.phone2) || undefined}
              aria-describedby={
                fieldErrors.phone2 ? "modal-phone2-error" : undefined
              }
            />
          </div>
          <FieldError id="modal-phone2-error" message={fieldErrors.phone2} />
        </div>
      </form>

      <div className={`app-modal-actions ${styles.modalActions}`}>
        <button
          type="button"
          className={styles.modalBtnSecondary}
          disabled={loading}
          onClick={closeForm}
        >
          Cancelar
        </button>
        <button
          type="submit"
          form="profile-address-form"
          className={styles.modalBtnPrimary}
          disabled={loading}
        >
          <LoadingButtonContent loading={loading} spinnerSize={18}>
            {isEdit ? "Actualizar" : "Guardar"}
          </LoadingButtonContent>
        </button>
      </div>
    </div>
  );
}
