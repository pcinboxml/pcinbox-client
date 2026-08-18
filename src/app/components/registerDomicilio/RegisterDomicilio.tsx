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

type Props = {
  envioKey?: string;
  setAddressByStore?: Dispatch<SetStateAction<Record<string, number>>>;
};

const POSTAL_CODE_NOT_FOUND =
  "Código postal no válido o no contemplado. Verifica e intenta de nuevo.";
const POSTAL_CODE_LOOKUP_FAILED =
  "No pudimos consultar el código postal. Intenta de nuevo.";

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
  const [postalCodeInput, setPostalCodeInput] = useState(() => {
    const raw = dataAddress?.codePostal;
    if (raw === undefined || raw === null || Number(raw) === 0) return "";
    return String(raw);
  });
  const savingRef = useRef(false);
  const postalLookupIdRef = useRef(0);

  const { requestPost } = useService();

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
        clearDependentAddressFields();
        return;
      }

      setPostalCodeError("");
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
    // Limpiar phone2 si solo contiene la lada sin el número
    if (finalAddress.phone2 && finalAddress.phone2.length <= 4) {
      finalAddress.phone2 = "";
    }
    const excludeKeys = ["noInt", "phone2"];

    const emptyFields = Object.entries(finalAddress)
      .filter(
        ([key, value]) =>
          !excludeKeys.includes(key) &&
          (value === "" || value === null || value === undefined),
      )
      .map(([key]) => key);

    if (emptyFields.length > 0) return;

    if (postalCodeError || postalCodes.length === 0) {
      setPostalCodeError((prev) => prev || POSTAL_CODE_NOT_FOUND);
      return;
    }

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

    try {
      const resp = await requestPost(
        isEditAddress.edit === false
          ? finalAddress
          : { ...finalAddress, idAddress: isEditAddress.idAddress },
        isEditAddress.edit === false
          ? "/address/registerAddress"
          : "/address/updatedAddress",
      );

      savingRef.current = false;
      setLoadingRegisterAddress(false);

      if (resp && resp.status === 200) {
        const previousIds = new Set(
          (dataUserAddress ?? []).map((addr) => Number(addr.idAddress)),
        );
        const data: AddressI[] = await resp.data.data.data;
        setDataUserAddress(data);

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
      }
    } catch (error: any) {
      savingRef.current = false;
      setLoadingRegisterAddress(false);
      setDataModal({
        isOpen: true,
        message: error.response?.data?.message || "Ocurrió un error",
        title: "Error",
        type: "error",
        children: undefined,
        preventClose: false,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };

  const handleOnChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;

    if (name === "codePostal") {
      const digits = value.replace(/\D/g, "").slice(0, 5);
      setPostalCodeInput(digits);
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
  };

  const handleOnSelect = async (
    event: SyntheticEvent<HTMLSelectElement, Event>,
  ) => {
    const { name, value } = event.currentTarget;
    setDataAddress((prev) => ({ ...prev, [name]: value }));
  };

  const getLadaAndNum = (phone: string = "") => {
    if (phone.startsWith("+")) {
      const ladaMatch = phone.match(/^(\+\d{1,3})/);
      if (ladaMatch) {
        return { lada: ladaMatch[1], num: phone.slice(ladaMatch[1].length) };
      }
    }
    return { lada: "+52", num: phone };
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
      const cleanNum = value.replace(/\D/g, "");
      setDataAddress((prev) => ({
        ...prev,
        [field]: `${current.lada}${cleanNum}`,
      }));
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
    <form className="flex flex-col flex-1 min-h-0 w-full" aria-busy={formBusy}>
      <fieldset
        disabled={loadingRegisterAddress}
        className="flex flex-col flex-1 min-h-0 w-full min-w-0 overflow-hidden border-0 p-0 m-0"
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <div className="mb-3">
            <label
              htmlFor="street"
              className="block text-sm font-semibold text-gray-600 mb-1"
            >
              Calle
            </label>
            <input
              id="street"
              type="text"
              className="form-control w-full"
              name="street"
              value={dataAddress?.street}
              onChange={handleOnChange}
              placeholder="Nombre de la calle"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div>
              <label
                htmlFor="noExt"
                className="block text-sm font-semibold text-gray-600 mb-1"
              >
                Número exterior
              </label>
              <input
                id="noExt"
                type="text"
                className="form-control w-full"
                name="noExt"
                value={dataAddress?.noExt}
                onChange={handleOnChange}
                placeholder="Ej. 310"
              />
            </div>
            <div>
              <label
                htmlFor="noInt"
                className="block text-sm font-semibold text-gray-600 mb-1"
              >
                Interior{" "}
                <span className="font-normal text-gray-400">(opcional)</span>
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
              className="block text-sm font-semibold text-gray-600 mb-1"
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
                className={`form-control w-full pr-10 ${
                  postalCodeError ? "border-red-400 focus:border-red-500" : ""
                }`}
                onChange={handleOnChange}
                value={postalCodeInput}
                placeholder="5 dígitos"
                aria-invalid={Boolean(postalCodeError) || undefined}
                aria-describedby={
                  postalCodeError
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
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[#bb3d4b]"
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
              <p className="mt-1.5 mb-0 text-xs text-gray-500">
                Consultando colonias y ubicación…
              </p>
            ) : null}
            {postalCodeError ? (
              <p
                id="codePostal-error"
                role="alert"
                className="mt-1.5 mb-0 text-xs text-[#bb3d4b] leading-snug"
              >
                {postalCodeError}
              </p>
            ) : null}
          </div>

          <div className="mb-3">
            <label
              htmlFor="cologne"
              className="block text-sm font-semibold text-gray-600 mb-1"
            >
              Colonia
            </label>
            <select
              id="cologne"
              name="cologne"
              className="form-select w-full"
              disabled={postalCodes.length === 0 || loadingPostalCode}
              onChange={handleOnSelect}
              value={dataAddress.cologne ?? ""}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div>
              <label
                htmlFor="state"
                className="block text-sm font-semibold text-gray-600 mb-1"
              >
                Estado
              </label>
              <select
                id="state"
                name="state"
                className="form-select w-full"
                disabled={postalCodes.length === 0 || loadingPostalCode}
                onChange={handleOnSelect}
                value={dataAddress.state ?? ""}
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
            </div>
            <div>
              <label
                htmlFor="city"
                className="block text-sm font-semibold text-gray-600 mb-1"
              >
                Ciudad
              </label>
              <select
                id="city"
                name="city"
                className="form-select w-full"
                disabled={postalCodes.length === 0 || loadingPostalCode}
                onChange={handleOnSelect}
                value={dataAddress.city ?? ""}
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
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-1">
            <div>
              <label
                htmlFor="phone1"
                className="block text-sm font-semibold text-gray-600 mb-1"
              >
                Teléfono 1
              </label>
              <div className="input-group flex items-stretch">
                <select
                  name="lada"
                  value={p1.lada}
                  onChange={(e) => handlePhonePartChange(e, "phone1")}
                  className="border bg-gray-50 outline-none p-1 text-sm rounded-l-md"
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
                  className="form-control w-full rounded-l-none"
                  name="num"
                  onChange={(e) => handlePhonePartChange(e, "phone1")}
                  value={p1.num}
                  placeholder="10 dígitos"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="phone2"
                className="block text-sm font-semibold text-gray-600 mb-1"
              >
                Teléfono 2{" "}
                <span className="font-normal text-gray-400">(opcional)</span>
              </label>
              <div className="input-group flex items-stretch">
                <select
                  name="lada"
                  value={p2.lada}
                  onChange={(e) => handlePhonePartChange(e, "phone2")}
                  className="border bg-gray-50 outline-none p-1 text-sm rounded-l-md"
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
                  className="form-control w-full rounded-l-none"
                  name="num"
                  onChange={(e) => handlePhonePartChange(e, "phone2")}
                  value={p2.num}
                  placeholder="Opcional"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 grid grid-cols-2 gap-3 px-5 pt-4 pb-5 border-t border-gray-200 bg-white">
          <button
            type="button"
            className="min-h-[42px] px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-600 font-medium cursor-pointer hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed"
            disabled={loadingRegisterAddress}
            onClick={() => {
              if (loadingRegisterAddress) return;
              setDataModal((prev) => ({ ...prev, isOpen: false }));
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => registerAddress(dataAddress)}
            disabled={
              loadingRegisterAddress ||
              loadingPostalCode ||
              Boolean(postalCodeError)
            }
            className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold cursor-pointer hover:bg-[#a32d39] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <LoadingButtonContent
              loading={loadingRegisterAddress}
              spinnerSize={20}
            >
              Guardar
            </LoadingButtonContent>
          </button>
        </div>
      </fieldset>
    </form>
  );
};

export default RegisterDomicilio;
