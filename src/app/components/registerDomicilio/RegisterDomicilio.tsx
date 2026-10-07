"use client";

import { AddressI } from "@/app/interfaces/address/address.interface";
import { DataSendI } from "@/app/interfaces/perfil/perfil.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import {
  ChangeEvent,
  Dispatch,
  SetStateAction,
  SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { MdAutorenew } from "react-icons/md";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "@/app/hooks/useBeforeUnloadGuard";
import {
  FieldError,
  invalidFieldClass,
} from "@/app/utils/formFieldValidation";
import { notifyAddressesChanged } from "@/app/utils/addressesSync";

type Props = {
  envioKey?: string;
  setAddressByStore?: Dispatch<SetStateAction<Record<string, number>>>;
};

const POSTAL_CODE_NOT_FOUND =
  "Código postal no válido o no contemplado. Verifica e intenta de nuevo.";
const POSTAL_CODE_LOOKUP_FAILED =
  "No pudimos consultar el código postal. Intenta de nuevo.";

type FieldKey =
  | "street"
  | "noExt"
  | "codePostal"
  | "cologne"
  | "state"
  | "city"
  | "phone1"
  | "phone2";

const FIELD_ORDER: FieldKey[] = [
  "street",
  "noExt",
  "codePostal",
  "cologne",
  "state",
  "city",
  "phone1",
  "phone2",
];

const isBlank = (value: unknown) => {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return value === 0 || Number.isNaN(value);
  return String(value).trim() === "";
};

const invalidClass = (hasError: boolean) => invalidFieldClass(hasError);

const getLadaAndNum = (phone: string = "") => {
  if (phone.startsWith("+")) {
    const ladaMatch = phone.match(/^(\+\d{1,3})/);
    if (ladaMatch) {
      return { lada: ladaMatch[1], num: phone.slice(ladaMatch[1].length) };
    }
  }
  return { lada: "+52", num: phone };
};

const RegisterDomicilio = ({ envioKey, setAddressByStore }: Props) => {
  const {
    setDataModal,
    setDataUserAddress,
    dataUserAddress,
    setDataAddress,
    dataAddress,
    isEditAddress,
    postalCodes,
    setPostalCodes,
  } = useTheContext();

  const [loadingRegisterAddress, setLoadingRegisterAddress] =
    useState<boolean>(false);
  const [loadingPostalCode, setLoadingPostalCode] = useState(false);
  const [postalCodeError, setPostalCodeError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>(
    {},
  );
  const [postalCodeInput, setPostalCodeInput] = useState(() => {
    const raw = dataAddress?.codePostal;
    if (raw === undefined || raw === null || Number(raw) === 0) return "";
    return String(raw);
  });
  const savingRef = useRef(false);
  const postalLookupIdRef = useRef(0);

  const { requestPost } = useService();

  const clearFieldError = (key: FieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const focusFirstError = (errors: Partial<Record<FieldKey, string>>) => {
    const first = FIELD_ORDER.find((key) => errors[key]);
    if (!first) return;
    const el = document.getElementById(first);
    requestAnimationFrame(() => {
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLElement) {
        el.focus({ preventScroll: true });
      }
    });
  };

  useBeforeUnloadGuard(loadingRegisterAddress || loadingPostalCode);

  const clearDependentAddressFields = () => {
    setDataAddress((prev) => ({
      ...prev,
      state: "",
      city: "",
      cologne: "",
    }));
  };

  const lookupPostalCode = async (postalCode: string) => {
    const lookupId = ++postalLookupIdRef.current;
    setLoadingPostalCode(true);
    setPostalCodeError("");
    setPostalCodes([]);

    try {
      const resp = await requestPost(
        { postalCode },
        "/geonames/getAddressWithPostalCode",
        { suppressErrorModal: true },
      );

      if (lookupId !== postalLookupIdRef.current) return;

      const codes = resp?.data?.data?.postalcodes ?? [];
      setPostalCodes(codes);

      if (!Array.isArray(codes) || codes.length === 0) {
        setPostalCodeError(POSTAL_CODE_NOT_FOUND);
        setFieldErrors((prev) => ({
          ...prev,
          codePostal: POSTAL_CODE_NOT_FOUND,
        }));
        clearDependentAddressFields();
        return;
      }

      setPostalCodeError("");
      clearFieldError("codePostal");
      clearFieldError("state");
      clearFieldError("city");
      setDataAddress((prev) => {
        const nextState = codes[0].adminName1;
        const nextCity = codes[0].adminName3 || codes[0].adminName2;
        const cologneStillValid = codes.some(
          (code: { placeName?: string }) =>
            code.placeName === prev.cologne,
        );
        return {
          ...prev,
          state: nextState,
          city: nextCity,
          cologne: cologneStillValid ? prev.cologne : "",
        };
      });
    } catch {
      if (lookupId !== postalLookupIdRef.current) return;
      setPostalCodes([]);
      setPostalCodeError(POSTAL_CODE_LOOKUP_FAILED);
      setFieldErrors((prev) => ({
        ...prev,
        codePostal: POSTAL_CODE_LOOKUP_FAILED,
      }));
      clearDependentAddressFields();
    } finally {
      if (lookupId === postalLookupIdRef.current) {
        setLoadingPostalCode(false);
      }
    }
  };

  const registerAddress = async (dataAddress: DataSendI) => {
    if (savingRef.current) return;

    let finalAddress = { ...dataAddress };
    if (!finalAddress.country?.trim()) {
      finalAddress.country = "México";
    }
    // Limpiar phone2 si solo contiene la lada sin el número
    if (finalAddress.phone2 && finalAddress.phone2.length <= 4) {
      finalAddress.phone2 = "";
    }

    const errors: Partial<Record<FieldKey, string>> = {};
    if (isBlank(finalAddress.street)) {
      errors.street = "Escribe la calle.";
    }
    if (isBlank(finalAddress.noExt)) {
      errors.noExt = "Escribe el número exterior.";
    }

    const postalDigits = postalCodeInput.replace(/\D/g, "");
    if (postalDigits.length !== 5) {
      errors.codePostal = "Ingresa un código postal de 5 dígitos.";
    } else if (postalCodeError || postalCodes.length === 0) {
      errors.codePostal = postalCodeError || POSTAL_CODE_NOT_FOUND;
    }

    if (isBlank(finalAddress.cologne)) {
      errors.cologne = "Selecciona una colonia.";
    }
    if (isBlank(finalAddress.state)) {
      errors.state = "Selecciona un estado.";
    }
    if (isBlank(finalAddress.city)) {
      errors.city = "Selecciona una ciudad.";
    }

    const phone1Digits = getLadaAndNum(finalAddress.phone1).num.replace(/\D/g, "");
    if (phone1Digits.length !== 10) {
      errors.phone1 = "Ingresa un teléfono de 10 dígitos.";
    }

    const phone2Digits = getLadaAndNum(finalAddress.phone2).num.replace(/\D/g, "");
    if (phone2Digits.length > 0 && phone2Digits.length !== 10) {
      errors.phone2 = "El teléfono 2 debe tener 10 dígitos o déjalo vacío.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.codePostal) {
        setPostalCodeError(errors.codePostal);
      }
      focusFirstError(errors);
      return;
    }

    setFieldErrors({});

    const isDuplicate = dataUserAddress.some((addr) => {
      if (
        isEditAddress.edit &&
        Number(addr.idAddress) === Number(isEditAddress.idAddress)
      ) {
        return false;
      }

      const normalize = (str: any) => String(str || "").trim().toLowerCase();

      return (
        normalize(addr.street) === normalize(finalAddress.street) &&
        normalize(addr.noExt) === normalize(finalAddress.noExt) &&
        normalize(addr.noInt) === normalize(finalAddress.noInt) &&
        Number(addr.postalCode) === Number(finalAddress.codePostal) &&
        normalize(addr.cologne) === normalize(finalAddress.cologne) &&
        normalize(addr.city) === normalize(finalAddress.city) &&
        normalize(addr.state) === normalize(finalAddress.state)
      );
    });

    if (isDuplicate) {
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Domicilio duplicado",
        message:
          "Ya tienes registrado un domicilio con estos mismos datos. Por favor, verifica la información.",
        showActions: true,
        children: undefined,
        preventClose: false,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }

    savingRef.current = true;
    setLoadingRegisterAddress(true);
    setDataModal((prev) => ({
      ...prev,
      preventClose: true,
      onClose: () => {},
      onConfirm: () => {},
    }));

    const payload = {
      ...finalAddress,
      codePostal: postalDigits,
      ...(isEditAddress.edit
        ? { idAddress: isEditAddress.idAddress }
        : {}),
    };

    try {
      const resp = await requestPost(
        payload,
        isEditAddress.edit === false
          ? "/address/registerAddress"
          : "/address/updatedAddress",
        { suppressErrorModal: true },
      );

      savingRef.current = false;
      setLoadingRegisterAddress(false);

      if (resp && resp.status === 200) {
        const previousIds = new Set(
          (dataUserAddress ?? []).map((addr) => Number(addr.idAddress)),
        );
        const data: AddressI[] = await resp.data.data.data;
        setDataUserAddress(data);
        notifyAddressesChanged({
          reason: isEditAddress.edit ? "update" : "create",
          idAddress: isEditAddress.edit
            ? Number(isEditAddress.idAddress)
            : undefined,
        });

        if (
          !isEditAddress.edit &&
          envioKey &&
          setAddressByStore &&
          Array.isArray(data) &&
          data.length > 0
        ) {
          const created =
            data.find((addr) => !previousIds.has(Number(addr.idAddress))) ??
            data.reduce((best, addr) =>
              Number(addr.idAddress) > Number(best.idAddress) ? addr : best,
            );
          if (created?.idAddress) {
            setAddressByStore((prev) => ({
              ...prev,
              [envioKey]: Number(created.idAddress),
            }));
          }
        }

        setDataAddress({
          city: "",
          codePostal: 0,
          cologne: "",
          country: "",
          noExt: "",
          phone1: "",
          phone2: "",
          state: "",
          street: "",
          noInt: "",
        });

        // Cerrar el form primero (evita cola de modales con preventClose).
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          preventClose: false,
          children: undefined,
        }));

        queueMicrotask(() => {
          setDataModal({
            isOpen: true,
            message:
              isEditAddress.edit === false
                ? "Tu domicilio se creó correctamente"
                : "Tu domicilio se actualizó correctamente",
            title: "Correcto",
            type: "success",
            children: undefined,
            preventClose: false,
            showActions: true,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        });
      } else {
        const apiMessage =
          resp?.data?.message ||
          "No se pudo guardar el domicilio. Intenta de nuevo.";
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          preventClose: false,
          children: undefined,
        }));
        queueMicrotask(() => {
          setDataModal({
            isOpen: true,
            message: apiMessage,
            title: "Error",
            type: "error",
            children: undefined,
            preventClose: false,
            showActions: true,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        });
      }
    } catch (error: any) {
      savingRef.current = false;
      setLoadingRegisterAddress(false);
      // Cerrar el form primero; si no, la cola global encola el error y solo
      // aparece al cerrar "Registrar/Editar domicilio".
      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        preventClose: false,
        children: undefined,
      }));
      queueMicrotask(() => {
        setDataModal({
          isOpen: true,
          message:
            error?.response?.data?.message ||
            "No se pudo guardar el domicilio. Intenta de nuevo.",
          title: "Error",
          type: "error",
          children: undefined,
          preventClose: false,
          showActions: true,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      });
    }
  };

  const handleOnChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;

    if (name === "codePostal") {
      const digits = value.replace(/\D/g, "").slice(0, 5);
      setPostalCodeInput(digits);
      clearFieldError("codePostal");
      setDataAddress((prev) => ({
        ...prev,
        codePostal: digits === "" ? 0 : Number(digits),
      }));

      if (digits.length < 5) {
        postalLookupIdRef.current += 1;
        setLoadingPostalCode(false);
        setPostalCodeError("");
        setPostalCodes([]);
        clearDependentAddressFields();
        return;
      }

      await lookupPostalCode(digits);
      return;
    }

    setDataAddress((prev) => ({ ...prev, [name]: value }));
    if (name === "street") clearFieldError("street");
    if (name === "noExt") clearFieldError("noExt");
  };

  const handleOnSelect = async (
    event: SyntheticEvent<HTMLSelectElement, Event>,
  ) => {
    const { name, value } = event.currentTarget;
    setDataAddress((prev) => ({ ...prev, [name]: value }));
    if (name === "cologne" || name === "state" || name === "city") {
      clearFieldError(name);
    }
  };

  const handlePhonePartChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    field: "phone1" | "phone2",
  ) => {
    const { name, value } = e.target;
    const current = getLadaAndNum(dataAddress?.[field] as string);

    if (name === "lada") {
      setDataAddress((prev) => ({
        ...prev,
        [field]: `${value}${current.num}`,
      }));
    } else {
      const cleanNum = value.replace(/\D/g, "").slice(0, 10);
      setDataAddress((prev) => ({
        ...prev,
        [field]: `${current.lada}${cleanNum}`,
      }));
      clearFieldError(field);
    }
  };

  const p1 = getLadaAndNum(dataAddress?.phone1 as string);
  const p2 = getLadaAndNum(dataAddress?.phone2 as string);

  useEffect(() => {
    const getDataCP = async () => {
      if (
        !dataAddress?.codePostal ||
        String(dataAddress.codePostal).length < 5
      ) {
        return;
      }
      await lookupPostalCode(String(dataAddress.codePostal));
    };

    if (isEditAddress?.edit === true) {
      void getDataCP();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formBusy = loadingRegisterAddress || loadingPostalCode;

  return (
    <form
      className="app-modal-split"
      aria-busy={formBusy}
      onSubmit={(event) => {
        event.preventDefault();
        void registerAddress(dataAddress);
      }}
      noValidate
    >
      <div className="app-modal-scroll px-5 py-4">
        <fieldset
          disabled={loadingRegisterAddress}
          className="min-w-0 border-0 p-0 m-0"
        >
          <div className="mb-3">
            <label
              htmlFor="street"
              className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
            >
              Calle
            </label>
            <input
              id="street"
              type="text"
              className={`form-control w-full ${invalidClass(Boolean(fieldErrors.street))}`}
              name="street"
              value={dataAddress?.street}
              onChange={handleOnChange}
              placeholder="Nombre de la calle"
              aria-invalid={Boolean(fieldErrors.street) || undefined}
              aria-describedby={fieldErrors.street ? "street-error" : undefined}
            />
            <FieldError id="street-error" message={fieldErrors.street} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div>
              <label
                htmlFor="noExt"
                className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
              >
                Número exterior
              </label>
              <input
                id="noExt"
                type="text"
                className={`form-control w-full ${invalidClass(Boolean(fieldErrors.noExt))}`}
                name="noExt"
                value={dataAddress?.noExt}
                onChange={handleOnChange}
                placeholder="Ej. 310"
                aria-invalid={Boolean(fieldErrors.noExt) || undefined}
                aria-describedby={fieldErrors.noExt ? "noExt-error" : undefined}
              />
              <FieldError id="noExt-error" message={fieldErrors.noExt} />
            </div>
            <div>
              <label
                htmlFor="noInt"
                className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
              >
                Interior{" "}
                <span className="font-normal text-gray-400 dark:text-zinc-400">(opcional)</span>
              </label>
              <input
                id="noInt"
                type="text"
                className="form-control w-full"
                name="noInt"
                value={dataAddress?.noInt}
                onChange={handleOnChange}
                placeholder="Ej. 4B"
              />
            </div>
          </div>

          <div className="mb-3">
            <label
              htmlFor="codePostal"
              className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
            >
              Código postal
            </label>
            <div className="relative">
              <input
                id="codePostal"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                name="codePostal"
                maxLength={5}
                className={`form-control w-full pr-10 ${invalidClass(
                  Boolean(fieldErrors.codePostal || postalCodeError),
                )}`}
                onChange={handleOnChange}
                value={postalCodeInput}
                placeholder="5 dígitos"
                aria-invalid={
                  Boolean(fieldErrors.codePostal || postalCodeError) ||
                  undefined
                }
                aria-describedby={
                  fieldErrors.codePostal || postalCodeError
                    ? "codePostal-error"
                    : loadingPostalCode
                      ? "codePostal-loading"
                      : undefined
                }
                disabled={loadingRegisterAddress}
              />
              {loadingPostalCode ? (
                <span
                  id="codePostal-loading"
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[var(--app-brand)]"
                  aria-live="polite"
                >
                  <MdAutorenew
                    size={18}
                    className="the-spinner"
                    aria-label="Consultando código postal"
                  />
                </span>
              ) : null}
            </div>
            {loadingPostalCode ? (
              <p className="mt-1.5 mb-0 text-xs text-gray-500 dark:text-zinc-400">
                Consultando colonias y ubicación…
              </p>
            ) : null}
            {fieldErrors.codePostal || postalCodeError ? (
              <FieldError
                id="codePostal-error"
                message={fieldErrors.codePostal || postalCodeError}
              />
            ) : null}
          </div>

          <div className="mb-3">
            <label
              htmlFor="cologne"
              className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
            >
              Colonia
            </label>
            <select
              id="cologne"
              name="cologne"
              className={`form-select w-full ${invalidClass(Boolean(fieldErrors.cologne))}`}
              disabled={postalCodes.length === 0 || loadingPostalCode}
              onChange={handleOnSelect}
              value={dataAddress.cologne ?? ""}
              aria-invalid={Boolean(fieldErrors.cologne) || undefined}
              aria-describedby={fieldErrors.cologne ? "cologne-error" : undefined}
            >
              <option value="">
                {loadingPostalCode
                  ? "Cargando colonias…"
                  : "Selecciona una colonia"}
              </option>
              {postalCodes.map((pCodes) => (
                <option key={pCodes.placeName} value={pCodes.placeName}>
                  {pCodes.placeName}
                </option>
              ))}
            </select>
            <FieldError id="cologne-error" message={fieldErrors.cologne} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div>
              <label
                htmlFor="state"
                className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
              >
                Estado
              </label>
              <select
                id="state"
                name="state"
                className={`form-select w-full ${invalidClass(Boolean(fieldErrors.state))}`}
                disabled={postalCodes.length === 0 || loadingPostalCode}
                onChange={handleOnSelect}
                value={dataAddress.state ?? ""}
                aria-invalid={Boolean(fieldErrors.state) || undefined}
                aria-describedby={fieldErrors.state ? "state-error" : undefined}
              >
                {postalCodes.length > 0 ? (
                  <option value={postalCodes[0].adminName1}>
                    {postalCodes[0].adminName1}
                  </option>
                ) : (
                  <option value="">
                    {loadingPostalCode ? "Cargando…" : "Selecciona un estado"}
                  </option>
                )}
              </select>
              <FieldError id="state-error" message={fieldErrors.state} />
            </div>
            <div>
              <label
                htmlFor="city"
                className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
              >
                Ciudad
              </label>
              <select
                id="city"
                name="city"
                className={`form-select w-full ${invalidClass(Boolean(fieldErrors.city))}`}
                disabled={postalCodes.length === 0 || loadingPostalCode}
                onChange={handleOnSelect}
                value={dataAddress.city ?? ""}
                aria-invalid={Boolean(fieldErrors.city) || undefined}
                aria-describedby={fieldErrors.city ? "city-error" : undefined}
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
                  <option value="">
                    {loadingPostalCode ? "Cargando…" : "Selecciona una ciudad"}
                  </option>
                )}
              </select>
              <FieldError id="city-error" message={fieldErrors.city} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-1">
            <div>
              <label
                htmlFor="phone1"
                className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
              >
                Teléfono 1
              </label>
              <div className="input-group flex items-stretch">
                <select
                  name="lada"
                  value={p1.lada}
                  onChange={(e) => handlePhonePartChange(e, "phone1")}
                  className="border bg-gray-50 dark:bg-zinc-900 outline-none p-1 text-sm rounded-l-md"
                  style={{ width: "70px" }}
                >
                  <option value="+52">+52</option>
                  <option value="+1">+1</option>
                  <option value="+34">+34</option>
                  <option value="+54">+54</option>
                  <option value="+57">+57</option>
                  <option value="+56">+56</option>
                  <option value="+51">+51</option>
                  <option value="+58">+58</option>
                </select>
                <input
                  id="phone1"
                  type="tel"
                  maxLength={10}
                  className={`form-control w-full rounded-l-none ${invalidClass(Boolean(fieldErrors.phone1))}`}
                  name="num"
                  onChange={(e) => handlePhonePartChange(e, "phone1")}
                  value={p1.num}
                  placeholder="10 dígitos"
                  aria-invalid={Boolean(fieldErrors.phone1) || undefined}
                  aria-describedby={fieldErrors.phone1 ? "phone1-error" : undefined}
                />
              </div>
              <FieldError id="phone1-error" message={fieldErrors.phone1} />
            </div>
            <div>
              <label
                htmlFor="phone2"
                className="block text-sm font-semibold text-gray-600 dark:text-zinc-300 mb-1"
              >
                Teléfono 2{" "}
                <span className="font-normal text-gray-400 dark:text-zinc-400">(opcional)</span>
              </label>
              <div className="input-group flex items-stretch">
                <select
                  name="lada"
                  value={p2.lada}
                  onChange={(e) => handlePhonePartChange(e, "phone2")}
                  className="border bg-gray-50 dark:bg-zinc-900 outline-none p-1 text-sm rounded-l-md"
                  style={{ width: "70px" }}
                >
                  <option value="+52">+52</option>
                  <option value="+1">+1</option>
                  <option value="+34">+34</option>
                  <option value="+54">+54</option>
                  <option value="+57">+57</option>
                  <option value="+56">+56</option>
                  <option value="+51">+51</option>
                  <option value="+58">+58</option>
                </select>
                <input
                  id="phone2"
                  type="tel"
                  maxLength={10}
                  className={`form-control w-full rounded-l-none ${invalidClass(Boolean(fieldErrors.phone2))}`}
                  name="num"
                  onChange={(e) => handlePhonePartChange(e, "phone2")}
                  value={p2.num}
                  placeholder="Opcional"
                  aria-invalid={Boolean(fieldErrors.phone2) || undefined}
                  aria-describedby={fieldErrors.phone2 ? "phone2-error" : undefined}
                />
              </div>
              <FieldError id="phone2-error" message={fieldErrors.phone2} />
            </div>
          </div>
        </fieldset>
      </div>

        <div className="app-modal-actions grid grid-cols-2 gap-3">
          <button
            type="button"
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-muted)] font-medium cursor-pointer hover:bg-[var(--app-surface-muted)] disabled:opacity-60 disabled:cursor-not-allowed"
            disabled={loadingRegisterAddress}
            onClick={() => {
              if (loadingRegisterAddress) return;
              setDataModal((prev) => ({ ...prev, isOpen: false }));
            }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loadingRegisterAddress || loadingPostalCode}
            className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold cursor-pointer hover:bg-[var(--app-brand-hover)] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <LoadingButtonContent
              loading={loadingRegisterAddress}
              spinnerSize={20}
            >
              Guardar
            </LoadingButtonContent>
          </button>
        </div>
    </form>
  );
};

export default RegisterDomicilio;
