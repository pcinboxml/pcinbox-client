"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import useService from "../services/useService";
import { AddressI } from "../interfaces/address/address.interface";
import { useTheContext } from "../services/globalContext";
import useStorage from "../services/useStorage";
import RegisterDomicilio from "../components/registerDomicilio/RegisterDomicilio";
import SelectDomicilio from "../components/selectDomicilio/SelectDomicilio";
import EliminarDomicilio from "../components/eliminarDomicilio/EliminarDomicilio";
import StoreLocationModalContent from "../components/modal/StoreLocationModalContent";

import { readCheckoutUiSession, readDeliveryMethodStash, writeCheckoutUiSession } from "../utils/checkoutSessionStorage";
import { getCheckoutDraftCached } from "../utils/checkoutDraftCache";
import {
  calculateCarrierInsuranceForGroup,
  calculateCarrierShippingForGroup,
} from "../utils/techsmartGabineteShipping";
import {
  buildInvalidShippingWarningMessage,
  computeShippingMethodAdjustments,
  findInvalidShippingSelections,
  groupProductsByDeliveryKey,
} from "../utils/checkoutShippingEligibility";
import { deliveryGroupKeyFromProduct } from "../utils/checkoutValidation";
import { subscribeAddressesChanged } from "../utils/addressesSync";

const useOpcionesEntrega = () => {
  const IVA = 0.16;

  const {
    dataUserAddress,
    setDataUserAddress,
    setIsEditAddress,
    setDataAddress,
    hasToken,
  } = useTheContext();

  const [addressesError, setAddressesError] = useState("");
  const [optionEnvio, setOptionEnvioState] = useState<Record<string, string>>({});

  const setOptionEnvio = (
    updater: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>),
  ) => {
    setOptionEnvioState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      writeCheckoutUiSession({ optionEnvio: next });
      return next;
    });
  };

  const [seguroEnvio, setSeguroEnvioState] = useState<Record<string, { required?: string; costo?: number }>>({});

  const setSeguroEnvio = (
    updater:
      | Record<string, { required?: string; costo?: number }>
      | ((prev: Record<string, { required?: string; costo?: number }>) => Record<string, { required?: string; costo?: number }>),
  ) => {
    setSeguroEnvioState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const requiredOnly = Object.fromEntries(
        Object.entries(next).map(([k, v]) => [k, v?.required ?? ""]),
      ) as Record<string, "si" | "no" | "">;
      writeCheckoutUiSession({ seguroEnvioRequired: requiredOnly });
      return next;
    });
  };

  const [addressByStore, setAddressByStoreState] = useState<Record<string, number>>({});

  const setAddressByStore = (
    updater: Record<string, number> | ((prev: Record<string, number>) => Record<string, number>),
  ) => {
    setAddressByStoreState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      writeCheckoutUiSession({ addressByStore: next });
      return next;
    });
  };

  const [costoEnvioProductByZone, setCostoEnvioProductByZone] = useState<
    Record<string, number>
  >({});
  const [shippingAdjustNotice, setShippingAdjustNotice] = useState<string | null>(
    null,
  );
  const [addressesHydrated, setAddressesHydrated] = useState(false);

  const { requestGet, requestPost, productsToShow } = useService();
  const { setDataModal } = useTheContext();

  const productsShippingKey = useMemo(
    () =>
      productsToShow
        ?.map(
          (p) =>
            `${p.idProduct}:${p.quantity}:${p.storeId ?? "null"}:${p.providerId}:${p.largo}:${p.width}:${p.height}`,
        )
        .join("|") ?? "",
    [productsToShow],
  );

  const optionEnvioKey = useMemo(
    () => JSON.stringify(optionEnvio ?? {}),
    [optionEnvio],
  );

  useEffect(() => {
    if (!productsToShow?.length || !Object.keys(optionEnvio).length) {
      return;
    }

    const invalidBefore = findInvalidShippingSelections(
      productsToShow,
      optionEnvio,
    );

    const adjustment = computeShippingMethodAdjustments(
      productsToShow,
      optionEnvio,
    );

    setShippingAdjustNotice(
      buildInvalidShippingWarningMessage(invalidBefore),
    );

    if (adjustment.changed) {
      setOptionEnvio(adjustment.nextSelections);
      if (adjustment.clearedKeys.length) {
        setAddressByStore((prev) => {
          const next = { ...prev };
          for (const key of adjustment.clearedKeys) {
            delete next[key];
          }
          return next;
        });
      }
    }

    const effectiveSelections = adjustment.changed
      ? adjustment.nextSelections
      : optionEnvio;

    const groups = groupProductsByDeliveryKey(productsToShow);

    setCostoEnvioProductByZone((prev) => {
      const next = { ...prev };
      for (const [key, method] of Object.entries(effectiveSelections)) {
        const groupProducts = groups[key];
        if (
          groupProducts &&
          (method === "paqueteexpress" || method === "estafeta")
        ) {
          next[key] = calculateCarrierShippingForGroup(groupProducts, method);
        }
      }
      if (adjustment.changed) {
        for (const key of adjustment.clearedKeys) {
          delete next[key];
        }
      }
      return next;
    });

    setSeguroEnvio((prev) => {
      const next = { ...prev };
      for (const [key, method] of Object.entries(effectiveSelections)) {
        const groupProducts = groups[key];
        if (
          groupProducts &&
          (method === "paqueteexpress" || method === "estafeta") &&
          next[key]?.required === "si"
        ) {
          next[key] = {
            required: "si",
            costo: calculateCarrierInsuranceForGroup(groupProducts),
          };
        }
      }
      if (adjustment.changed) {
        for (const key of adjustment.clearedKeys) {
          next[key] = { required: "", costo: 0 };
        }
      }
      return next;
    });
  }, [productsShippingKey, optionEnvioKey, productsToShow]);

  const handleOnChangeSeguroEnvio = async (
    event: ChangeEvent<HTMLInputElement>,
    envioKey: string,
  ) => {
    const { value } = event.target;

    if (productsToShow && productsToShow.length > 0) {
      const groupProducts = productsToShow.filter(
        (item) => deliveryGroupKeyFromProduct(item) === envioKey,
      );

      if (groupProducts.length > 0) {
        let insuranceCost = 0;
        if (value === "si") {
          insuranceCost = calculateCarrierInsuranceForGroup(groupProducts);
        }

        setSeguroEnvio((prev) => ({
          ...prev,
          [envioKey]: {
            required: value,
            costo: insuranceCost,
          },
        }));
      }
    }
  };

  // En tu hook useOpcionesEntrega

  const handleOnChangeOptionEnvio = async (
    event: ChangeEvent<HTMLInputElement>,
    envioKey: string,
  ) => {
    const { value } = event.target;

    setOptionEnvio((prev) => ({
      ...prev,
      [envioKey]: value,
    }));

    if (value === "sucursal") {
      setSeguroEnvio((prev) => ({
        ...prev,
        [envioKey]: {
          required: "",
          costo: 0,
        },
      }));

      setAddressByStore((prev) => ({
        ...prev,
        [envioKey]: Number(0),
      }));
      setCostoEnvioProductByZone((prev) => {
        const next = { ...prev };
        delete next[envioKey];
        return next;
      });
    } else {
      const currentAddressId = addressByStore[envioKey];
      let isValidCurrentAddress = false;

      if (currentAddressId && dataUserAddress) {
        const address = dataUserAddress.find(
          (a) => Number(a.idAddress) === Number(currentAddressId)
        );
        // Cualquier domicilio existente sirve para abrir sin forzar re-selección;
        // la cobertura de envioLeon se valida al cotizar zona.
        isValidCurrentAddress = Boolean(address);
      }

      if (isValidCurrentAddress) {
        // Si el domicilio actual es válido para esta paquetería, no abrimos el modal
        return;
      }

      setAddressByStore((prev) => {
        const next = { ...prev };
        delete next[envioKey];
        return next;
      });
      setCostoEnvioProductByZone((prev) => {
        const next = { ...prev };
        delete next[envioKey];
        return next;
      });
      void (async () => {
        if (!addressesHydrated) {
          await loadingAddressUser();
        }
        setDataModal({
          isOpen: true,
          title: "Selecciona el domicilio",
          type: "info",
          showActions: false,
          message: (
            <SelectDomicilio
              key={`${envioKey}-${value}-${addressByStore[envioKey] || "empty"}`}
              addressByStore={addressByStore}
              setAddressByStore={setAddressByStore}
              envioKey={envioKey}
              setOptionEnvio={setOptionEnvio}
              addressesReady
            />
          ),
          children: undefined,
          onClose: () => {
            setOptionEnvio((prev) => ({
              ...prev,
              [envioKey]: "",
            }));
            setAddressByStore((prev) => ({
              ...prev,
              [envioKey]: 0,
            }));
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
      })();
    }
  };

  const handleChangeAddress = (envioKey: string) => {
    void (async () => {
      if (!addressesHydrated) {
        await loadingAddressUser();
      }
      setDataModal({
        isOpen: true,
        title: "Selecciona otro domicilio",
        type: "info",
        showActions: false,
        message: (
          <SelectDomicilio
            key={`${envioKey}-${addressByStore[envioKey] || "empty"}-change`}
            addressByStore={addressByStore}
            setAddressByStore={setAddressByStore}
            envioKey={envioKey}
            setOptionEnvio={setOptionEnvio}
            isChangeMode={true}
            addressesReady
          />
        ),
        children: undefined,
        onClose: () => {
          // En modo cambio, si se cierra no borramos nada
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
    })();
  };

  const handleRemoveAddress = async (address: AddressI) => {
    setDataModal({
      isOpen: true,
      type: "info",
      title: "Cuidado",
      message: (
        <EliminarDomicilio
          address={address}
          addressByStore={addressByStore}
          setAddressByStore={setAddressByStore}
          setOptionEnvio={setOptionEnvio}
          setCostoEnvioProductByZone={setCostoEnvioProductByZone}
        />
      ),
      children: undefined,
      showActions: false,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: async () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // --- FUNCIÓN getValuesStorage CORREGIDA ---
  // Ahora carga todos los estados necesarios desde localStorage.
  // const getValuesStorage = () => {
  //   if (typeof window !== "undefined") {
  //     const stored = localStorage.getItem("progressPay");
  //     if (stored) {
  //       const store = JSON.parse(stored);

  //       if (store.optionEnvio) {
  //         setOptionEnvio(store.optionEnvio);
  //       }
  //       if (store.addressByStore) {
  //         setAddressByStore(store.addressByStore);
  //       }
  //       if (store.costoEnvioProductByZone) {
  //         setCostoEnvioProductByZone(store.costoEnvioProductByZone);
  //       }
  //     }
  //   }
  // };

  const getValuesStorage2 = async () => {
    try {
      const draft = await getCheckoutDraftCached(async () => {
        const resp = await requestGet("/checkout/getDraft", false);
        return resp?.data?.data ?? null;
      });
      if (!draft?.deliveryGroups) return;

      const newOptionEnvio: Record<string, string> = {};
      const newSeguroEnvio: Record<string, any> = {};
      const newAddressByStore: Record<string, number> = {};
      const newCostoEnvioProductByZone: Record<string, number> = {};

      for (const [key, selection] of Object.entries(draft.deliveryGroups)) {
        const item = selection as any;
        newOptionEnvio[key] = item.shipping_method || "";
        newSeguroEnvio[key] = {
          required: item.wantsInsurance ?? "",
          costo: 0,
        };
        newAddressByStore[key] = Number(item.idAddress) || 0;
        // No poner 0 en envioLeon: la UI interpreta 0 como "Gratis" antes de cotizar zona.
        if (item.shipping_method && item.shipping_method !== "envioLeon") {
          newCostoEnvioProductByZone[key] = 0;
        }
      }

      for (const [key, stashed] of Object.entries(readDeliveryMethodStash())) {
        if (!stashed.shipping_method || newOptionEnvio[key]) continue;
        newOptionEnvio[key] = stashed.shipping_method;
        newSeguroEnvio[key] = newSeguroEnvio[key] ?? {
          required: stashed.wantsInsurance ?? "",
          costo: 0,
        };
        if (stashed.idAddress && !newAddressByStore[key]) {
          newAddressByStore[key] = stashed.idAddress;
        }
      }

      setOptionEnvio(newOptionEnvio);
      setSeguroEnvio(newSeguroEnvio);
      setAddressByStore(newAddressByStore);
      setCostoEnvioProductByZone(newCostoEnvioProductByZone);

      if (productsToShow?.length) {
        for (const [key, selection] of Object.entries(draft.deliveryGroups)) {
          const groupProducts = productsToShow.filter(
            (p) => deliveryGroupKeyFromProduct(p) === key,
          );
          if (!groupProducts.length) continue;

          const groupSelection = selection as {
            shipping_method?: string;
            wantsInsurance?: string;
          };
          if (!groupSelection.shipping_method) continue;

          const shippingCost = calculateCarrierShippingForGroup(
            groupProducts,
            groupSelection.shipping_method,
          );
          const insuranceCost =
            groupSelection.wantsInsurance === "si"
              ? calculateCarrierInsuranceForGroup(groupProducts)
              : 0;

          newCostoEnvioProductByZone[key] = shippingCost;
          if (groupSelection.wantsInsurance === "si") {
            newSeguroEnvio[key] = {
              required: "si",
              costo: insuranceCost,
            };
          }
        }

        setCostoEnvioProductByZone((prev) => ({
          ...prev,
          ...newCostoEnvioProductByZone,
        }));
        setSeguroEnvio((prev) => ({
          ...prev,
          ...newSeguroEnvio,
        }));
      }
    } catch {
      // sin borrador previo
    }
  };

  // --- FIN DE FUNCIÓN CORREGIDA ---

  const loadingAddressUser = useCallback(async () => {
    setAddressesError("");
    try {
      const resp = await requestGet("/address/hasAddressUser");
      if (resp!.status == 200) {
        const data: AddressI[] = await resp!.data.data.data;
        setDataUserAddress(Array.isArray(data) ? data : []);
      } else {
        setDataUserAddress([]);
        setAddressesError(
          "No pudimos cargar tus domicilios. Intenta de nuevo.",
        );
      }
    } catch {
      setDataUserAddress([]);
      setAddressesError(
        "No pudimos cargar tus domicilios. Revisa tu conexión e intenta de nuevo.",
      );
    } finally {
      setAddressesHydrated(true);
    }
  }, [requestGet, setDataUserAddress]);

  // Sync cross-tab: perfil (u otra pestaña) creó/editó/archivó → refetch.
  useEffect(() => {
    if (!hasToken) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void loadingAddressUser();
      }, 300);
    };

    const unsub = subscribeAddressesChanged(() => {
      scheduleRefresh();
    });

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        scheduleRefresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      unsub();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hasToken, loadingAddressUser]);

  const handleFormRegisterAddress = (envioKey?: string) => {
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
      children: (
        <RegisterDomicilio
          envioKey={envioKey}
          setAddressByStore={envioKey ? setAddressByStore : undefined}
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

  const handleFormEditAddress = async (addressProp: AddressI) => {
    setIsEditAddress({
      edit: true,
      idAddress: addressProp.idAddress,
    });

    setDataModal({
      isOpen: true,
      type: "info",
      message: "",
      title: "Editar domicilio",
      children: <RegisterDomicilio />,
      showActions: false,
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const generateCostoByZone = useCallback(
    async (destino: number) => {
      try {
        const resp = await requestPost(
          { idAddress: destino },
          "/checkout/calculateZoneShipping",
          { suppressErrorModal: true },
        );
        if (resp!.status === 200) {
          return resp!.data.data?.cost || 0;
        }
        return null;
      } catch (error) {
        return null;
      }
    },
    [requestPost],
  );


  const showUbicationStore = (storeId: string): void => {
    setDataModal({
      isOpen: true,
      type: "info",
      title: "Ubicación de sucursal",
      showActions: false,
      message: <StoreLocationModalContent storeId={storeId} />,
      children: undefined,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  function calcPriceEnvio(cantidad: number) {
    if (cantidad < 1) return 0;

    const bloque = Math.ceil(cantidad / 1000);
    return bloque * 17.4;
  }

  useEffect(() => {
    const ui = readCheckoutUiSession();
    const stash = readDeliveryMethodStash();
    const optionEnvio = { ...(ui.optionEnvio ?? {}) };
    for (const [key, stashed] of Object.entries(stash)) {
      if (!optionEnvio[key] && stashed.shipping_method) {
        optionEnvio[key] = stashed.shipping_method;
      }
    }
    if (Object.keys(optionEnvio).length > 0) {
      setOptionEnvioState(optionEnvio);
    }
    if (ui.addressByStore && Object.keys(ui.addressByStore).length > 0) {
      setAddressByStoreState(ui.addressByStore);
    }
    if (ui.seguroEnvioRequired && Object.keys(ui.seguroEnvioRequired).length > 0) {
      setSeguroEnvioState(
        Object.fromEntries(
          Object.entries(ui.seguroEnvioRequired).map(([k, v]) => [
            k,
            { required: v, costo: 0 },
          ]),
        ),
      );
    }
  }, []);

  useEffect(() => {
    if (!hasToken) return;
    void getValuesStorage2();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasToken]);

  return {
    showUbicationStore,
    handleOnChangeOptionEnvio,
    handleRemoveAddress,
    handleChangeAddress,
    setIsEditAddress,
    // getValuesStorage,
    getValuesStorage2,
    loadingAddressUser,
    handleFormRegisterAddress,
    handleFormEditAddress,
    optionEnvio,
    setOptionEnvio,
    addressByStore,
    setAddressByStore,
    dataUserAddress,
    generateCostoByZone,
    costoEnvioProductByZone,
    setCostoEnvioProductByZone,
    handleOnChangeSeguroEnvio,
    seguroEnvio,
    calcPriceEnvio,
    shippingAdjustNotice,
    addressesHydrated,
    addressesError,
  };
};

export default useOpcionesEntrega;
