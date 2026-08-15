"use client";

import { useTheContext } from "@/app/services/globalContext";
import { Alert } from "@mui/material";
import { CheckCircle } from "lucide-react";
import { Dispatch, SetStateAction, useEffect, useState } from "react";

type Props = {
  envioKey: string;
  selectedOption: string;
  addressByStore: Record<string, number>;
  setAddressByStore: Dispatch<SetStateAction<Record<string, number>>>;
  setOptionEnvio: Dispatch<SetStateAction<Record<string, string>>>;
  isChangeMode?: boolean;
};

const SelectDomicilio = ({
  envioKey,
  selectedOption: _selectedOption,
  addressByStore,
  setAddressByStore,
  setOptionEnvio,
  isChangeMode = false,
}: Props) => {
  const { dataUserAddress, setDataModal } = useTheContext();

  const [localAddressByStore, setLocalAddressByStore] =
    useState<Record<string, number>>(addressByStore);

  useEffect(() => {
    setLocalAddressByStore(addressByStore);
  }, [addressByStore]);

  const selectedId = Number(localAddressByStore[envioKey] || 0);
  const hasSelectedAddress = selectedId > 0;
  const addresses = dataUserAddress ?? [];

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full">
      {addresses.length > 0 ? (
        <>
          <div
            className="flex-1 min-h-0 overflow-y-auto flex flex-col"
            style={{ padding: "1rem 1.35rem", gap: "0.75rem" }}
          >
            {addresses.map((address) => {
              const isSelected =
                String(selectedId) === String(address.idAddress);

              return (
                <label
                  key={address.idAddress}
                  className={`relative block cursor-pointer rounded-xl border-2 transition-colors ${
                    isSelected
                      ? "border-[#bb3d4b] bg-red-50"
                      : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                  }`}
                  style={{ padding: "1rem 1.15rem" }}
                >
                  <input
                    type="radio"
                    name={`domicilio-${envioKey}`}
                    className="sr-only"
                    value={address.idAddress}
                    checked={isSelected}
                    onChange={() => {
                      // Solo selección local; el padre se actualiza en Aceptar
                      // para no disparar cotización/modales al cambiar de radio.
                      setLocalAddressByStore((prev) => ({
                        ...prev,
                        [envioKey]: Number(address.idAddress),
                      }));
                    }}
                  />

                  <div
                    className="flex items-start"
                    style={{ gap: "0.85rem", paddingRight: "1.75rem" }}
                  >
                    <div
                      className={`shrink-0 rounded-full border-2 flex items-center justify-center ${
                        isSelected
                          ? "border-[#bb3d4b] bg-[#bb3d4b]"
                          : "border-gray-300 bg-white"
                      }`}
                      style={{
                        width: "18px",
                        height: "18px",
                        marginTop: "2px",
                      }}
                    >
                      {isSelected && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className="m-0 text-[0.9375rem] font-semibold text-gray-800 leading-snug"
                        style={{ marginBottom: "0.25rem" }}
                      >
                        {address.street} #{address.noExt}
                        {address.noInt && ` Int. ${address.noInt}`}
                      </p>
                      <p
                        className="m-0 text-[0.8125rem] text-gray-500 leading-relaxed"
                        style={{ marginTop: "0.2rem" }}
                      >
                        {address.cologne}, {address.city}
                      </p>
                      <p className="m-0 text-[0.8125rem] text-gray-500 leading-relaxed">
                        {address.state}, {address.country} · CP {address.postalCode}
                      </p>
                      <p className="m-0 mt-0.5 text-[0.75rem] text-gray-400">
                        {address.phone1}
                        {address.phone2 && ` · ${address.phone2}`}
                      </p>
                    </div>

                    {isSelected && (
                      <CheckCircle
                        size={18}
                        className="absolute text-[#bb3d4b]"
                        style={{ top: "0.85rem", right: "0.85rem" }}
                      />
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          <div className="shrink-0 grid grid-cols-2 gap-3 px-5 py-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                if (!isChangeMode) {
                  setLocalAddressByStore((prev) => ({
                    ...prev,
                    [envioKey]: 0,
                  }));
                  setAddressByStore((prev) => ({
                    ...prev,
                    [envioKey]: 0,
                  }));
                  setOptionEnvio((prev) => ({
                    ...prev,
                    [envioKey]: "",
                  }));
                }
                setDataModal((prev) => ({ ...prev, isOpen: false }));
              }}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-600 font-medium cursor-pointer hover:bg-gray-50"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={!hasSelectedAddress}
              onClick={() => {
                setAddressByStore((prev) => ({
                  ...prev,
                  [envioKey]: selectedId,
                }));
                setDataModal((prev) => ({ ...prev, isOpen: false }));
              }}
              className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold cursor-pointer hover:bg-[#a32d39] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Aceptar
            </button>
          </div>
        </>
      ) : (
        <Alert severity="info" className="mx-5 my-4">
          No hay domicilios disponibles
        </Alert>
      )}
    </div>
  );
};

export default SelectDomicilio;
