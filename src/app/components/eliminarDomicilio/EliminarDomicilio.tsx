"use client";

import { AddressI } from "@/app/interfaces/address/address.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { Dispatch, SetStateAction, useRef, useState } from "react";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "@/app/hooks/useBeforeUnloadGuard";
import { notifyAddressesChanged } from "@/app/utils/addressesSync";

const EliminarDomicilio = ({
  address,
  addressByStore,
  setAddressByStore,
  setOptionEnvio,
  setCostoEnvioProductByZone,
}: {
  address: AddressI;
  addressByStore: Record<string, number>;
  setAddressByStore: Dispatch<SetStateAction<Record<string, number>>>;
  setOptionEnvio: Dispatch<SetStateAction<Record<string, string>>>;
  setCostoEnvioProductByZone: Dispatch<SetStateAction<Record<string, number>>>;
}) => {
  const { requestPost } = useService();
  const { setDataUserAddress, setDataModal } = useTheContext();
  const [loadingRemoveAddress, setLoadingRemoveAddress] =
    useState<boolean>(false);
  const removingRef = useRef(false);

  useBeforeUnloadGuard(loadingRemoveAddress);

  const clearGroupsUsingAddress = () => {
    const targetId = Number(address.idAddress);

    setOptionEnvio((prev) => {
      const next = { ...prev };
      for (const [key, id] of Object.entries(addressByStore)) {
        if (Number(id) === targetId) {
          next[key] = "";
        }
      }
      return next;
    });

    setAddressByStore((prev) => {
      const next = { ...prev };
      for (const [key, id] of Object.entries(next)) {
        if (Number(id) === targetId) {
          next[key] = 0;
        }
      }
      return next;
    });

    setCostoEnvioProductByZone((prev) => {
      const next = { ...prev };
      for (const [key, id] of Object.entries(addressByStore)) {
        if (Number(id) === targetId) {
          delete next[key];
        }
      }
      return next;
    });
  };

  const unlockModalClose = () => {
    setDataModal((prev) => ({
      ...prev,
      preventClose: false,
    }));
  };

  return (
    <div className="app-modal-split">
      <div className="app-modal-scroll px-5 py-4 text-center">
        <p className="m-0 mb-4 text-base font-semibold text-gray-700 dark:text-zinc-200">
          ¿Seguro que deseas eliminar el domicilio?
        </p>
        <div className="rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-900 px-4 py-3 text-left">
          <p className="m-0 text-[0.9375rem] font-semibold text-gray-800 dark:text-zinc-100">
            {address.street} #{address.noExt}
            {address.noInt && ` Int. ${address.noInt}`}
          </p>
          <p className="m-0 mt-1 text-[0.8125rem] text-gray-500 dark:text-zinc-400">
            {address.cologne}, {address.city} · CP {address.postalCode}
          </p>
        </div>
      </div>

      <div className="app-modal-actions grid grid-cols-2 gap-3">
        <button
          type="button"
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-muted)] font-medium cursor-pointer hover:bg-[var(--app-surface-muted)] disabled:opacity-60 disabled:cursor-not-allowed"
          disabled={loadingRemoveAddress}
          onClick={() => {
            if (loadingRemoveAddress) return;
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          }}
        >
          Cancelar
        </button>

        <button
          type="button"
          onClick={async () => {
            if (removingRef.current || loadingRemoveAddress) return;
            removingRef.current = true;
            try {
              setLoadingRemoveAddress(true);
              setDataModal((prev) => ({
                ...prev,
                preventClose: true,
                onClose: () => {},
              }));
              const resp = await requestPost(
                { idAddress: address.idAddress },
                "/address/removeAddress",
                { suppressErrorModal: true },
              );
              setLoadingRemoveAddress(false);

              if (resp!.status == 200) {
                const data = await resp!.data;
                setDataUserAddress(data.data.data);
                clearGroupsUsingAddress();
                notifyAddressesChanged({
                  reason: "archive",
                  idAddress: Number(address.idAddress),
                });

                setDataModal((prev) => ({
                  ...prev,
                  isOpen: false,
                  preventClose: false,
                  children: undefined,
                }));

                queueMicrotask(() => {
                  setDataModal({
                    isOpen: true,
                    message: "El domicilio fue eliminado correctamente",
                    title: "Correcto",
                    type: "success",
                    showActions: true,
                    children: undefined,
                    onClose: () => {
                      setDataModal((prev) => ({ ...prev, isOpen: false }));
                    },
                    onConfirm: () => {
                      setDataModal((prev) => ({ ...prev, isOpen: false }));
                    },
                  });
                });
              } else {
                removingRef.current = false;
                unlockModalClose();
              }
            } catch (error) {
              removingRef.current = false;
              setLoadingRemoveAddress(false);
              unlockModalClose();
            }
          }}
          disabled={loadingRemoveAddress}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--app-destructive-border,#fca5a5)] bg-[var(--app-destructive-solid,#b91c1c)] text-[var(--app-destructive-on-solid,#fff)] font-bold cursor-pointer hover:bg-[var(--app-destructive-solid-hover,#991b1b)] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <LoadingButtonContent loading={loadingRemoveAddress} spinnerSize={20}>
            Eliminar
          </LoadingButtonContent>
        </button>
      </div>
    </div>
  );
};

export default EliminarDomicilio;
