"use client";

import { AddressI } from "@/app/interfaces/address/address.interface";
import { DataSendI } from "@/app/interfaces/perfil/perfil.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { ChangeEvent, SyntheticEvent, useEffect, useState } from "react";
import { MdAutorenew } from "react-icons/md";

const RegisterDomicilio = () => {
  const {
    setDataModal,
    setDataUserAddress,
    setDataAddress,
    dataAddress,
    isEditAddress,
    postalCodes,
    setPostalCodes,
  } = useTheContext();

  const [loadingRegisterAddress, setLoadingRegisterAddress] =
    useState<boolean>(false);

  const { requestPost } = useService();

  const registerAddress = async (dataAddress: DataSendI) => {
    const excludeKeys = ["noInt", "phone2"];

    const emptyFields = Object.entries(dataAddress)
      .filter(
        ([key, value]) =>
          !excludeKeys.includes(key) &&
          (value === "" || value === null || value === undefined),
      )
      .map(([key]) => key);

    if (emptyFields.length > 0) return;

    setLoadingRegisterAddress(true);

    try {
      const resp = await requestPost(
        isEditAddress.edit === false
          ? dataAddress
          : { ...dataAddress, idAddress: isEditAddress.idAddress },
        isEditAddress.edit === false
          ? "/address/registerAddress"
          : "/address/updatedAddress",
      );

      setLoadingRegisterAddress(false);

      if (resp && resp.status === 200) {
        const data: AddressI[] = await resp.data.data.data;
        setDataUserAddress(data);

        setDataModal({
          isOpen: true,
          message:
            isEditAddress.edit === false
              ? "Tu domicilio se creó correctamente"
              : "Tu domicilio se actualizó correctamente",
          title: "Correcto",
          type: "success",
          children: undefined,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });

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
      }
    } catch (error: any) {
      setLoadingRegisterAddress(false);
      setDataModal({
        isOpen: true,
        message: error.response?.data?.message || "Ocurrió un error",
        title: "Error",
        type: "error",
        children: undefined,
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

  useEffect(() => {
    const getDataCP = async () => {
      const resp = await requestPost(
        { postalCode: dataAddress?.codePostal },
        "/geonames/getAddressWithPostalCode",
      );

      if (resp.status === 200) {
        const dataResp = await resp.data.data;
        setPostalCodes(dataResp.postalcodes);
      }
    };

    if (dataAddress && isEditAddress?.edit === true) {
      getDataCP();
    }
  }, [dataAddress]);

  return (
    <form className="flex flex-col flex-1 min-h-0 w-full">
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
            <input
              id="phone1"
              type="text"
              className="form-control w-full"
              name="phone1"
              onChange={handleOnChange}
              value={dataAddress?.phone1}
              placeholder="10 dígitos"
            />
          </div>
          <div>
            <label htmlFor="phone2" className="block text-sm font-semibold text-gray-600 mb-1">
              Teléfono 2 <span className="font-normal text-gray-400">(opcional)</span>
            </label>
            <input
              id="phone2"
              type="text"
              className="form-control w-full"
              name="phone2"
              onChange={handleOnChange}
              value={dataAddress?.phone2}
              placeholder="Opcional"
            />
          </div>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-2 gap-3 px-5 py-4 border-t border-gray-200">
        <button
          type="button"
          className="min-h-[42px] px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-600 font-medium cursor-pointer hover:bg-gray-50"
          onClick={() => setDataModal((prev) => ({ ...prev, isOpen: false }))}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => registerAddress(dataAddress)}
          disabled={loadingRegisterAddress}
          className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold cursor-pointer hover:bg-[#a32d39] disabled:opacity-60"
        >
          {loadingRegisterAddress ? (
            <MdAutorenew size={20} className="mx-auto animate-spin" />
          ) : (
            "Guardar"
          )}
        </button>
      </div>
    </form>
  );
};

export default RegisterDomicilio;
