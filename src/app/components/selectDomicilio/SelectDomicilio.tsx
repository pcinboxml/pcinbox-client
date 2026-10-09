"use client";

import { useTheContext } from "@/app/services/globalContext";
import EmptyState from "@/app/components/emptyState/EmptyState";
import { CheckCircle } from "lucide-react";
import { Dispatch, SetStateAction, useEffect, useState } from "react";
import RegisterDomicilio from "../registerDomicilio/RegisterDomicilio";

type Props = {
  envioKey: string;
  addressByStore: Record<string, number>;
  setAddressByStore: Dispatch<SetStateAction<Record<string, number>>>;
  setOptionEnvio: Dispatch<SetStateAction<Record<string, string>>>;
  isChangeMode?: boolean;
  /** false mientras se hidratan domicilios del servidor */
  addressesReady?: boolean;
};

const SelectDomicilio = ({
  envioKey,
  addressByStore,
  setAddressByStore,
  setOptionEnvio,
  isChangeMode = false,
  addressesReady = true,
}: Props) => {
  const {
    dataUserAddress,
    setDataModal,
    setIsEditAddress,
    setDataAddress,
  } = useTheContext();

  const [localAddressByStore, setLocalAddressByStore] =
    useState<Record<string, number>>(addressByStore);

  useEffect(() => {
    setLocalAddressByStore(addressByStore);
  }, [addressByStore]);

  const selectedId = Number(localAddressByStore[envioKey] || 0);
  const hasSelectedAddress = selectedId > 0;
  const addresses = dataUserAddress ?? [];
  const [ready, setReady] = useState(addressesReady);

  useEffect(() => {
    setReady(addressesReady);
  }, [addressesReady]);

  useEffect(() => {
    if (addresses.length > 0) setReady(true);
  }, [addresses.length]);

  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const openRegisterAddress = () => {
    setIsEditAddress({
      edit: false,
      idAddress: 0,
    });
    setDataAddress({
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
    setDataModal({
      isOpen: true,
      type: "info",
      message: "",
      title: "Registrar domicilio",
      // Sustituye el modal “sin domicilios” / selección; no esperar a cerrarlo.
      replaceCurrent: true,
      children: (
        <RegisterDomicilio
          envioKey={envioKey}
          setAddressByStore={setAddressByStore}
        />
      ),
      showActions: false,
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  return (
    <div className="app-modal-split">
      {addresses.length > 0 ? (
        <>
          <div
            className="app-modal-scroll flex flex-col"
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
                      ? "border-[var(--app-brand)] bg-red-50 dark:bg-[color-mix(in_srgb,var(--app-brand)_18%,transparent)] dark:border-[var(--app-brand)] dark:shadow-[0_0_18px_color-mix(in srgb, var(--app-brand) 20%, transparent)]"
                      : "border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-gray-300 hover:bg-gray-50 dark:hover:border-zinc-500 dark:hover:bg-zinc-800"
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
                          ? "border-[var(--app-brand)] bg-[var(--app-brand)]"
                          : "border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-900"
                      }`}
                      style={{
                        width: "18px",
                        height: "18px",
                        marginTop: "2px",
                      }}
                    >
                      {isSelected && (
                        <div className="w-1.5 h-1.5 rounded-full bg-[var(--app-brand-ink,#fff)]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`m-0 text-[0.9375rem] font-semibold leading-snug ${
                          isSelected
                            ? "text-gray-900 dark:text-zinc-50"
                            : "text-gray-800 dark:text-zinc-100"
                        }`}
                        style={{ marginBottom: "0.25rem" }}
                      >
                        {address.street} #{address.noExt}
                        {address.noInt && ` Int. ${address.noInt}`}
                      </p>
                      <p
                        className={`m-0 text-[0.8125rem] leading-relaxed ${
                          isSelected
                            ? "text-gray-600 dark:text-zinc-300"
                            : "text-gray-500 dark:text-zinc-400"
                        }`}
                        style={{ marginTop: "0.2rem" }}
                      >
                        {address.cologne}, {address.city}
                      </p>
                      <p
                        className={`m-0 text-[0.8125rem] leading-relaxed ${
                          isSelected
                            ? "text-gray-600 dark:text-zinc-300"
                            : "text-gray-500 dark:text-zinc-400"
                        }`}
                      >
                        {address.state}, {address.country} · CP {address.postalCode}
                      </p>
                      <p
                        className={`m-0 mt-0.5 text-[0.75rem] ${
                          isSelected
                            ? "text-gray-500 dark:text-zinc-400"
                            : "text-gray-400 dark:text-zinc-500"
                        }`}
                      >
                        {address.phone1}
                        {address.phone2 && ` · ${address.phone2}`}
                      </p>
                    </div>

                    {isSelected && (
                      <CheckCircle
                        size={18}
                        className="absolute text-[var(--app-brand)] dark:text-[var(--app-brand)] dark:drop-shadow-[0_0_8px_color-mix(in srgb, var(--app-brand) 55%, transparent)]"
                        style={{ top: "0.85rem", right: "0.85rem" }}
                      />
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          <div className="app-modal-actions grid grid-cols-2 gap-3">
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
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-muted)] font-medium cursor-pointer hover:bg-[var(--app-surface-muted)]"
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
              className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold cursor-pointer hover:bg-[var(--app-brand-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Aceptar
            </button>
          </div>
        </>
      ) : !ready ? (
        <div
          className="app-modal-scroll px-5 py-8 text-center text-sm text-[var(--app-text-muted)]"
          aria-busy="true"
        >
          Cargando domicilios…
        </div>
      ) : (
        <>
          <div className="app-modal-scroll px-5 py-4 flex flex-col gap-3">
            <EmptyState
              title="No hay domicilios disponibles"
              description="Registra una dirección de envío para continuar."
              icon="address"
              compact
            />
          </div>
          <div className="app-modal-actions">
            <button
              type="button"
              onClick={openRegisterAddress}
              className="min-h-[42px] w-full px-4 py-2 rounded-lg border-0 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold cursor-pointer hover:bg-[var(--app-brand-hover)]"
            >
              Agregar domicilio
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default SelectDomicilio;
