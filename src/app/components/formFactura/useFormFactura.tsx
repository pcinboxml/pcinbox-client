"use client";

import { ChangeEvent, FormEvent, SyntheticEvent, useRef, useState } from "react";
import { useTheContext } from "../../services/globalContext";
import useService from "../../services/useService";
import {
  CatalagosCFDI,
  DataSendI,
  FacturacionI,
} from "../../interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "../../interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import {
  isBlankValue,
  showFieldErrors,
} from "../../utils/formFieldValidation";
import { billingPostalCodeForApi } from "../../utils/billingPayload";

type BillingFieldKey =
  | "companyName"
  | "rfc"
  | "CFDI"
  | "taxRegimen"
  | "methodPay"
  | "codePostal"
  | "state"
  | "city";

const POSTAL_CODE_NOT_FOUND =
  "Código postal no válido o no contemplado. Verifica e intenta de nuevo.";
const POSTAL_CODE_LOOKUP_FAILED =
  "No pudimos consultar el código postal. Intenta de nuevo.";

const useFormFactura = () => {
  const { setDataModal, setRutaImgPerfil } = useTheContext();
  const { requestPost, requestGet } = useService();

  const [showLoader, setShowLoader] = useState<boolean>(false);
  const [dataPerfil, setDataPerfil] = useState<{
    email: string;
    name: string;
    lastname: string;
  }>({ email: "", name: "", lastname: "" });
  const [showLineaProgress, setShowLinearProgress] = useState<boolean>(false);

  const [dataAddress, setDataAddress] = useState<DataSendI>({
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
  const [catalagoCFDi, setCatalagoCFDI] = useState<{
    regimenesFiscales: {
      clave: string;
      descripcion: string;
    }[];
    usosCFDI: {
      clave: string;
      descripcion: string;
      persona: string;
    }[];
  } | null>();

  const [dataFacturacion, setDataFacturacion] = useState<FacturacionI>({
    // street: "",
    // noExt: "",
    // noInt: "",
    codePostal: 0,
    // cologne: "",
    state: "",
    city: "",
    CFDI: "",
    companyName: "",
    methodPay: "",
    // observations: "",
    rfc: "",
    taxRegimen: "",
    country: "México",
  });
  const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
  const [postalCodes2, setPostalCodes2] = useState<PostalCodeLookupI[]>([]);
  const [postalCodeInput, setPostalCodeInput] = useState("");
  const [loadingPostalCode, setLoadingPostalCode] = useState(false);
  const postalLookupIdRef = useRef(0);
  const [loadingDataAddress, setLoadingDataAddress] = useState<boolean>(false);
  const [loadingDataFacturacion, setLoadingDataFacturacion] =
    useState<boolean>(false);
  const submittingAddressRef = useRef(false);
  const submittingBillingRef = useRef(false);
  const [billingFieldErrors, setBillingFieldErrors] = useState<
    Partial<Record<BillingFieldKey, string>>
  >({});

  const onChangeUploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files![0];

    if (file) {
      if (
        file.type != "image/png" &&
        file.type != "image/jpeg" &&
        file.type != "image/jpg"
      ) {
        setDataModal({
          isOpen: true,
          type: "error",
          title: `Archivo no permitido`,
          message: `El archivo ${file.name} no está permitido para usarlo como foto de perfil`,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
        return;
      }

      const formData = new FormData();
      formData.append("file", file);

      try {
        setShowLinearProgress(true);
        setShowLoader(true);
        const resp = await requestPost(formData, "/user/uploadPhotoUser");
        setShowLoader(false);
        setShowLinearProgress(false);
        if (resp!.status == 200) {
          setRutaImgPerfil(resp!.data.data.rutaImg);
          setDataModal({
            isOpen: true,
            type: "success",
            title: `Correcto`,
            message: "Foto actualizada correctamente",
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () => {
              setDataModal((prev) => ({ ...prev, isOpen: false }));
            },
          });
          return;
        }
      } catch (error: any) {
        setShowLoader(false);
        setShowLinearProgress(false);
        setDataModal({
          isOpen: true,
          type: "error",
          title: `Error`,
          message: error.response.data.message || error.message,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
        return;
      }
    }
  };

  const getPhotoUser = async () => {
    try {
      const resp = await requestGet("/user/getPhotoUser");
      if (resp!.status == 200) {
        setRutaImgPerfil(resp!.data.data.rutaImg);
      }
    } catch (error: any) {}
  };

  const handleOnChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;

    if (name == "codePostal" && value.length == 5) {
      try {
        const resp = await requestPost(
          {
            postalCode: value,
          },
          "/geonames/getAddressWithPostalCode",
          { suppressErrorModal: true },
        );

        if (resp?.status == 200) {
          const postalcodes = resp?.data?.data?.postalcodes;
          setPostalCodes(Array.isArray(postalcodes) ? postalcodes : []);
        } else {
          setPostalCodes([]);
        }
      } catch {
        setPostalCodes([]);
      }
    } else if (name == "codePostal" && value.length < 5) {
      setPostalCodes([]);
    }

    setDataAddress((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleOnChange2 = async (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;

    if (name === "codePostal") {
      const digits = value.replace(/\D/g, "").slice(0, 5);
      setPostalCodeInput(digits);
      setDataFacturacion((prev) => ({
        ...prev,
        codePostal: digits === "" ? 0 : Number(digits),
      }));
      setBillingFieldErrors((prev) => {
        if (!prev.codePostal) return prev;
        const next = { ...prev };
        delete next.codePostal;
        return next;
      });

      if (digits.length < 5) {
        postalLookupIdRef.current += 1;
        setLoadingPostalCode(false);
        setPostalCodes2([]);
        setDataFacturacion((prev) => ({
          ...prev,
          state: "",
          city: "",
        }));
        return;
      }

      const lookupId = ++postalLookupIdRef.current;
      setLoadingPostalCode(true);

      try {
        const resp = await requestPost(
          { postalCode: digits },
          "/geonames/getAddressWithPostalCode",
          { suppressErrorModal: true },
        );

        if (lookupId !== postalLookupIdRef.current) return;

        if (resp?.status === 200) {
          const postalcodes = resp?.data?.data?.postalcodes;
          const list = Array.isArray(postalcodes) ? postalcodes : [];
          setPostalCodes2(list);

          if (list.length > 0) {
            setDataFacturacion((prev) => ({
              ...prev,
              codePostal: Number(digits),
              state: list[0]?.adminName1 || "",
              city: list[0]?.adminName3 || list[0]?.adminName2 || "",
            }));
            setBillingFieldErrors((prev) => {
              const next = { ...prev };
              delete next.codePostal;
              delete next.state;
              delete next.city;
              return next;
            });
          } else {
            setDataFacturacion((prev) => ({
              ...prev,
              state: "",
              city: "",
            }));
            setBillingFieldErrors((prev) => ({
              ...prev,
              codePostal: POSTAL_CODE_NOT_FOUND,
            }));
          }
        } else {
          setPostalCodes2([]);
          setDataFacturacion((prev) => ({
            ...prev,
            state: "",
            city: "",
          }));
          setBillingFieldErrors((prev) => ({
            ...prev,
            codePostal: POSTAL_CODE_LOOKUP_FAILED,
          }));
        }
      } catch {
        if (lookupId !== postalLookupIdRef.current) return;
        setPostalCodes2([]);
        setDataFacturacion((prev) => ({
          ...prev,
          state: "",
          city: "",
        }));
        setBillingFieldErrors((prev) => ({
          ...prev,
          codePostal: POSTAL_CODE_LOOKUP_FAILED,
        }));
      } finally {
        if (lookupId === postalLookupIdRef.current) {
          setLoadingPostalCode(false);
        }
      }
      return;
    }

    setDataFacturacion((prev) => ({
      ...prev,
      [name]: value,
    }));
    setBillingFieldErrors((prev) => {
      const key = name as BillingFieldKey;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingAddressRef.current || loadingDataAddress) return;

    const excludeKeys = ["noInt", "phone2"];

    const emptyFields = Object.entries(dataAddress)
      .filter(
        ([key, value]) =>
          !excludeKeys.includes(key) &&
          (value === "" || value === null || value === undefined),
      )
      .map(([key]) => key);

    if (emptyFields.length > 0) {
      return;
    }

    submittingAddressRef.current = true;
    setLoadingDataAddress(true);

    try {
      const resp = await requestPost(dataAddress, "/address/registerAddress", {
        suppressErrorModal: true,
      });

      submittingAddressRef.current = false;
      setLoadingDataAddress(false);

      if (resp && resp.status == 200) {
        setDataModal({
          isOpen: true,
          message: "Tu domicilio se creo correctamente",
          title: "Correcto",
          type: "success",
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        return;
      }
    } catch (error: any) {
      submittingAddressRef.current = false;
      setLoadingDataAddress(false);

      setDataModal({
        isOpen: true,
        message: "Ocurrio un error, intentalo de nuevo",
        title: "Error",
        type: "error",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }
  };

  const onSubmit2 = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingBillingRef.current || loadingDataFacturacion) return;

    const errors: Partial<Record<BillingFieldKey, string>> = {};
    const postal = String(dataFacturacion.codePostal ?? "").replace(/\D/g, "");

    if (isBlankValue(dataFacturacion.companyName)) {
      errors.companyName = "Ingresa la razón social.";
    }
    if (isBlankValue(dataFacturacion.rfc)) errors.rfc = "Ingresa el RFC.";
    if (isBlankValue(dataFacturacion.CFDI)) {
      errors.CFDI = "Selecciona el uso de CFDI.";
    }
    if (isBlankValue(dataFacturacion.taxRegimen)) {
      errors.taxRegimen = "Selecciona el régimen fiscal.";
    }
    if (isBlankValue(dataFacturacion.methodPay)) {
      errors.methodPay = "Selecciona el método de pago.";
    }
    if (postal.length !== 5) {
      errors.codePostal = "Ingresa un código postal de 5 dígitos.";
    }
    if (isBlankValue(dataFacturacion.state)) {
      errors.state = "Selecciona un estado.";
    }
    if (isBlankValue(dataFacturacion.city)) {
      errors.city = "Selecciona una ciudad.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setBillingFieldErrors, [
        "companyName",
        "rfc",
        "CFDI",
        "taxRegimen",
        "methodPay",
        "codePostal",
        "state",
        "city",
      ], {
        CFDI: "factura-cfdi",
        codePostal: "factura-cp",
        state: "factura-state",
        city: "factura-city",
        companyName: "factura-companyName",
        rfc: "factura-rfc",
        taxRegimen: "factura-taxRegimen",
        methodPay: "factura-methodPay",
      });
      return;
    }
    setBillingFieldErrors({});

    try {
      submittingBillingRef.current = true;
      setLoadingDataFacturacion(true);

      const resp = await requestPost(
        {
          companyName: dataFacturacion.companyName.trim(),
          rfc: dataFacturacion.rfc.trim(),
          cfdi: dataFacturacion.CFDI,
          taxRegimen: dataFacturacion.taxRegimen,
          methodPay: dataFacturacion.methodPay,
          codePostal: billingPostalCodeForApi(dataFacturacion.codePostal),
          state: dataFacturacion.state,
          city: dataFacturacion.city,
        },
        "/billing/createBilling",
        { suppressErrorModal: true },
      );

      submittingBillingRef.current = false;
      setLoadingDataFacturacion(false);

      setDataModal((prev) => ({ ...prev, isOpen: false }));
      if (resp.status == 200) {
        setDataModal({
          isOpen: true,
          type: "success",
          title: "Correcto",
          message: "Datos de facturación registrados correctamente",
          onClose: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
        return;
      }
    } catch (error: any) {
      submittingBillingRef.current = false;
      setLoadingDataFacturacion(false);

      setDataModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message: "Ocurrio un error, intentelo de nuevo",
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }
  };

  const handleOnSelect = async (
    event: SyntheticEvent<HTMLSelectElement, Event>,
  ) => {
    const { name, value } = event.currentTarget;

    const first = postalCodes?.[0];
    setDataAddress((prev) => ({
      ...prev,
      cologne: name == "cologne" ? value : prev.cologne,
      state: first?.adminName1 || prev.state,
      city: first?.adminName3 || first?.adminName2 || prev.city,
    }));
  };

  const handleOnSelect2 = async (
    event: SyntheticEvent<HTMLSelectElement, Event>,
  ) => {
    const { name, value } = event.currentTarget;

    if (name != "cologne" && name != "state" && name != "city") {
      setDataFacturacion((prev) => ({
        ...prev,
        [name]: value,
      }));
      setBillingFieldErrors((prev) => {
        const key = name as BillingFieldKey;
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else {
      const first = postalCodes2?.[0];
      setDataFacturacion((prev) => ({
        ...prev,
        state: first?.adminName1 || prev.state,
        city: first?.adminName3 || first?.adminName2 || prev.city,
      }));
      setBillingFieldErrors((prev) => {
        const next = { ...prev };
        delete next.state;
        delete next.city;
        return next;
      });
    }
  };

  const getCatalagoCfdi = async () => {
    const resp = await fetch("/json/catalagoCfdi.json");
    if (resp.status == 200) {
      const data: CatalagosCFDI = await resp.json();
      setCatalagoCFDI(data);
    } else {
      setCatalagoCFDI(null);
    }
  };

  return {
    showLoader,
    dataPerfil,
    dataAddress,
    postalCodes,
    postalCodes2,
    dataFacturacion,
    loadingDataAddress,
    showLineaProgress,
    catalagoCFDi,
    loadingDataFacturacion,
    setDataPerfil,
    onChangeUploadPhoto,
    getPhotoUser,
    handleOnChange,
    handleOnChange2,
    onSubmit,
    onSubmit2,
    setDataAddress,
    handleOnSelect,
    handleOnSelect2,
    getCatalagoCfdi,
    billingFieldErrors,
    postalCodeInput,
    loadingPostalCode,
    //  getAddressAuth,
  };
};

export default useFormFactura;
