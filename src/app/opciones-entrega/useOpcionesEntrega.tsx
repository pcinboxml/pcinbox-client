"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import useService from "../services/useService";
import { AddressI } from "../interfaces/address/address.interface";
import { useTheContext } from "../services/globalContext";
import useStorage from "../services/useStorage";
import RegisterDomicilio from "../components/registerDomicilio/RegisterDomicilio";
import SelectDomicilio from "../components/selectDomicilio/SelectDomicilio";
import EliminarDomicilio from "../components/eliminarDomicilio/EliminarDomicilio";
import { Clock, ExternalLink, MapPin } from "lucide-react";
import { MdLocationOn } from "react-icons/md";

import { readCheckoutUiSession, writeCheckoutUiSession } from "../utils/checkoutSessionStorage";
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

const useOpcionesEntrega = () => {
  const IVA = 0.16;

  const {
    dataUserAddress,
    setDataUserAddress,
    setIsEditAddress,
    setDataAddress,
    hasToken,
  } = useTheContext();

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
        (item) =>
          `${item.storeId ?? "null"}-${item.providerId}` === envioKey,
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
    }
  };

  const handleChangeAddress = (envioKey: string) => {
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

      setOptionEnvio(newOptionEnvio);
      setSeguroEnvio(newSeguroEnvio);
      setAddressByStore(newAddressByStore);
      setCostoEnvioProductByZone(newCostoEnvioProductByZone);

      if (productsToShow?.length) {
        for (const [key, selection] of Object.entries(draft.deliveryGroups)) {
          const groupProducts = productsToShow.filter(
            (p) => `${p.storeId ?? "null"}-${p.providerId}` === key,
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

  const loadingAddressUser = async () => {
    try {
      const resp = await requestGet("/address/hasAddressUser");
      if (resp!.status == 200) {
        const data: AddressI[] = await resp!.data.data.data;

        setDataUserAddress(data);
      } else {
        setDataUserAddress([]);
      }
    } catch (error: any) {
      setDataUserAddress([]);
    } finally {
      setAddressesHydrated(true);
    }
  };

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
      } catch (error) {
        return null;
      }
      return 0;
    },
    [requestPost],
  );

  const showUbicationStore = (storeId: string): void => {
    let horarios: { horarios: { dia: any; hora: any }[]; storeId: string }[] = [
      {
        storeId: "PCinBOX-SFD",
        horarios: [
          { dia: "Lunes a Viernes", hora: "9:00am a 6:30pm" },
          { dia: "Sábado", hora: "9:00am a 2:30pm" },
          { dia: "Domingo", hora: "Cerrado" },
        ],
      },
      {
        storeId: "PCinBOX-AG2D",
        horarios: [
          { dia: "Lunes a Viernes", hora: "9:00am a 7:00pm" },
          { dia: "Sábado", hora: "9:00am a 3:00pm" },
          { dia: "Domingo", hora: "Cerrado" },
        ],
      },
      {
        storeId: "PCinBOX-León",
        horarios: [
          { dia: "Lunes a Viernes", hora: "10:30am a 7:00pm" },
          { dia: "Sábado", hora: "10:30am a 3:00pm" },
          { dia: "Domingo", hora: "Cerrado" },
        ],
      },
      {
        storeId: "PCinBOX-AGD",
        horarios: [
          {
            dia: "Lunes a Viernes",
            hora: "9:00am a 6:30pm",
          },
          { dia: "Sábado", hora: "9:00am a 2:30pm" },
          { dia: "Domingo", hora: "Cerrado" },
        ],
      },
    ];

    setDataModal({
      isOpen: true,
      type: "info",
      title: "Ubicación de sucursal",
      showActions: false,
      message: (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            overflowX: "hidden",
            gap: "1.15rem",
            padding: "1rem 1.25rem 1.15rem",
            boxSizing: "border-box",
            width: "100%",
          }}
        >
          {/* Dirección */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              Ubicación
            </p>
            <p
              style={{
                margin: 0,
                color: "#334155",
                fontWeight: 500,
                lineHeight: 1.55,
                fontSize: "0.9rem",
              }}
            >
              {(() => {
                switch (storeId) {
                  case "PCinBOX-SFD":
                    return `
                         Carretera Panamericana #708 Condominio Santa Fe Tecno Park Jesús María, Ciudad: Aguascalientes.
                        `;
                  case "PCinBOX-AG2D":
                    return `Av. Convención de 1914 Norte #1405 Col. Arboledas, Ciudad: Aguascalientes.`;

                  case "PCinBOX-AGD":
                    return `Av. Convención de 1914 Norte #201 Col. Gremial CP:20030 Aguascalientes Aguascalientes.`;

                  case "PCinBOX-León":
                    return `Blvd. Juan Alonso de Torres Pte. No. 1917 Local 1 Colonia Unión Comunitaria de León C.P 37239 Ciudad de León, Guanajuato, México`;

                  default:
                    return "Tienda desconocida";
                }
              })()}
            </p>
          </div>

          {/* Horarios */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <Clock className="w-4 h-4" />
              Horarios
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
              {horarios
                .filter((itemF) => itemF.storeId === storeId)[0]
                .horarios.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.55rem 0.75rem",
                      background: "#f8fafc",
                      borderRadius: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        color: "#334155",
                      }}
                    >
                      {item.dia}
                    </span>
                    <span
                      style={{
                        fontSize: "0.875rem",
                        fontWeight: 700,
                        color: item.hora === "Cerrado" ? "#dc2626" : "#059669",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.hora}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* CTA Button */}
          <a
            onClick={() => {
              let url = "";

              switch (storeId) {
                case "PCinBOX-SFD":
                  url =
                    "https://www.google.com/maps/place/CEDIS+DICOTECH/@22.0252284,-102.2861256,17z/data=!3m1!4b1!4m6!3m5!1s0x8429e5885d9bfb11:0x70022dc2ed8396ef!8m2!3d22.0252284!4d-102.2835507!16s%2Fg%2F11l2q9rmt5?entry=ttu&g_ep=EgoyMDI2MDEyNi4wIKXMDSoASAFQAw%3D%3D";
                  break;
                case "PCinBOX-León":
                  url =
                    "https://www.google.com/maps/place/pcinbox/@21.145074,-101.649971,17z/data=!3m2!4b1!5s0x842bbec23a6339d7:0x97fd35425c83c996!4m6!3m5!1s0x842bbf44ccdc84cd:0x38a155fcdc248313!8m2!3d21.1450741!4d-101.6451001!16s%2Fg%2F11mvmjh65f?entry=ttu&g_ep=EgoyMDI2MDEyNi4wIKXMDSoASAFQAw%3D%3D";
                  break;
                case "PCinBOX-AG2D":
                  url =
                    "https://www.google.com/maps/place/Zegucom+c%C3%B3mputo+AGUASCALIENTES/@21.8984101,-102.3046535,17z/data=!3m1!4b1!4m6!3m5!1s0x8429eef5ca83ab93:0x609128c20d232c21!8m2!3d21.8984101!4d-102.3020786!16s%2Fg%2F1tjz884g?entry=ttu&g_ep=EgoyMDI2MDEyNi4wIKXMDSoASAFQAw%3D%3D";
                  break;
                case "PCinBOX-AGD":
                case "PCinBOX-AG":
                  url =
                    "https://www.google.com/maps/place/DICOTECH+Gremial/@21.8995775,-102.3018894,16z/data=!4m10!1m2!2m1!1sAv.+Convenci%C3%B3n+de+1914+Norte+%23201+Col.+Gremial+CP:20030+Aguascalientes+Aguascalientes.!3m6!1s0x8429ef0e6225de6f:0xfd013390fcaed156!8m2!3d21.9007454!4d-102.2914005!15sCldBdi4gQ29udmVuY2nDs24gZGUgMTkxNCBOb3J0ZSAjMjAxIENvbC4gR3JlbWlhbCBDUDoyMDAzMCBBZ3Vhc2NhbGllbnRlcyBBZ3Vhc2NhbGllbnRlcy5aViJUYXYgY29udmVuY2nDs24gZGUgMTkxNCBub3J0ZSAjMjAxIGNvbCBncmVtaWFsIGNwIDIwMDMwIGFndWFzY2FsaWVudGVzIGFndWFzY2NhbGllbnRlcyB...";
                  break;
                default:
                  url = "";
              }
              if (url) window.open(url, "_blank");
            }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              width: "100%",
              marginTop: "0.35rem",
              marginBottom: "0.15rem",
              padding: "0.85rem 1rem",
              boxSizing: "border-box",
              background: "#0f172a",
              color: "#fff",
              fontWeight: 700,
              borderRadius: 8,
              cursor: "pointer",
              textDecoration: "none",
            }}
          >
            <MdLocationOn className="w-4 h-4" />
            Ver en Google Maps
          </a>
        </div>
      ),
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
    if (ui.optionEnvio && Object.keys(ui.optionEnvio).length > 0) {
      setOptionEnvioState(ui.optionEnvio);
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
  };
};

export default useOpcionesEntrega;
