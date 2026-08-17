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

type Props = {
  envioKey?: string;
  setAddressByStore?: Dispatch<SetStateAction<Record<string, number>>>;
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
  const savingRef = useRef(false);

  const { requestPost } = useService();

  useEffect(() => {
    if (!loadingRegisterAddress) return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [loadingRegisterAddress]);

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
        message: "Ya tienes registrado un domicilio con estos mismos datos. Por favor, verifica la información.",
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

    if (name === "codePostal" && value.length === 5) {
      const resp = await requestPost(
        { postalCode: value },
        "/geonames/getAddressWithPostalCode",
      );

      if (resp.status === 200) {
        const dataResp = await resp.data.data;
        setPostalCodes(dataResp.postalcodes);

        if (dataResp.postalcodes.length > 0) {
          setDataAddress((prev) => ({
            ...prev,
            state: dataResp.postalcodes[0].adminName1,
            city:
              dataResp.postalcodes[0].adminName3 ||
              dataResp.postalcodes[0].adminName2,
          }));
        }
      }
    } else if (name === "codePostal" && value.length < 5) {
      setPostalCodes([]);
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
    field: "phone1" | "phone2"
  ) => {
    const { name, value } = e.target;
    const current = getLadaAndNum(dataAddress?.[field] as string);

    if (name === "lada") {
      setDataAddress(prev => ({ ...prev, [field]: `${value}${current.num}` }));
    } else {
      const cleanNum = value.replace(/\D/g, "");
      setDataAddress(prev => ({ ...prev, [field]: `${current.lada}${cleanNum}` }));
    }
  };

  const p1 = getLadaAndNum(dataAddress?.phone1 as string);
  const p2 = getLadaAndNum(dataAddress?.phone2 as string);

  useEffect(() => {
    const getDataCP = async () => {
      // Evitar petición si no hay CP o si no está completo
      if (!dataAddress?.codePostal || String(dataAddress.codePostal).length < 5) return;

      const resp = await requestPost(
        { postalCode: dataAddress.codePostal },
        "/geonames/getAddressWithPostalCode",
      );

      if (resp?.status === 200) {
        const dataResp = await resp.data.data;
        setPostalCodes(dataResp.postalcodes);
      }
    };

    // Solo queremos cargar los CP iniciales al abrir el modal de edición
    if (isEditAddress?.edit === true) {
      getDataCP();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form className="flex flex-col flex-1 min-h-0 w-full" aria-busy={loadingRegisterAddress}>
      <fieldset
        disabled={loadingRegisterAddress}
        className="flex flex-col flex-1 min-h-0 w-full min-w-0 border-0 p-0 m-0"
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <div className="mb-3">
            <label htmlFor="street" className="block text-sm font-semibold text-gray-600 mb-1">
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
              <label htmlFor="noExt" className="block text-sm font-semibold text-gray-600 mb-1">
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
              <label htmlFor="noInt" className="block text-sm font-semibold text-gray-600 mb-1">
                Interior <span className="font-normal text-gray-400">(opcional)</span>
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
            <label htmlFor="codePostal" className="block text-sm font-semibold text-gray-600 mb-1">
              Código postal
            </label>
            <input
              id="codePostal"
              type="number"
              name="codePostal"
              className="form-control w-full"
              onChange={handleOnChange}
              value={dataAddress?.codePostal === 0 ? "" : dataAddress?.codePostal}
              placeholder="5 dígitos"
            />
          </div>

          <div className="mb-3">
            <label htmlFor="cologne" className="block text-sm font-semibold text-gray-600 mb-1">
              Colonia
            </label>
            <select
              id="cologne"
              name="cologne"
              className="form-select w-full"
              disabled={postalCodes.length === 0}
              onChange={handleOnSelect}
              value={dataAddress.cologne ?? ""}
            >
              <option value="">Selecciona una colonia</option>
              {postalCodes.map((pCodes) => (
                <option key={pCodes.placeName} value={pCodes.placeName}>
                  {pCodes.placeName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div>
              <label htmlFor="state" className="block text-sm font-semibold text-gray-600 mb-1">
                Estado
              </label>
              <select
                id="state"
                name="state"
                className="form-select w-full"
                disabled={postalCodes.length === 0}
                onChange={handleOnSelect}
                value={dataAddress.state ?? ""}
              >
                {postalCodes.length > 0 ? (
                  <option value={postalCodes[0].adminName1}>
                    {postalCodes[0].adminName1}
                  </option>
                ) : (
                  <option value="">Selecciona un estado</option>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="city" className="block text-sm font-semibold text-gray-600 mb-1">
                Ciudad
              </label>
              <select
                id="city"
                name="city"
                className="form-select w-full"
                disabled={postalCodes.length === 0}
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
                  <option value="">Selecciona una ciudad</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-1">
            <div>
              <label htmlFor="phone1" className="block text-sm font-semibold text-gray-600 mb-1">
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
              <label htmlFor="phone2" className="block text-sm font-semibold text-gray-600 mb-1">
                Teléfono 2 <span className="font-normal text-gray-400">(opcional)</span>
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
            onClick={() => setDataModal((prev) => ({ ...prev, isOpen: false }))}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => registerAddress(dataAddress)}
            className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold cursor-pointer hover:bg-[#a32d39] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loadingRegisterAddress ? (
              <MdAutorenew size={20} className="mx-auto animate-spin" />
            ) : (
              "Guardar"
            )}
          </button>
        </div>
      </fieldset>
    </form>
  );
};

export default RegisterDomicilio;
