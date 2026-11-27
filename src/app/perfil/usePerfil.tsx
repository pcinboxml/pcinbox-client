"use client";

import { ChangeEvent, FormEvent, SyntheticEvent, useCallback, useRef, useState } from "react";
import { AddressI } from "../interfaces/address/address.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import {
  CatalagosCFDI,
  DataSendI,
  FacturacionI,
  BillingRecordI,
} from "../interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "../interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import RemoveAccountComponent from "../components/removeAccountComponent/RemoveAccountComponent";
import { getAuthProfile, getAuthUserId } from "../utils/authStorage";
import {
  getCachedProfilePhotoUrl,
  setCachedProfilePhotoUrl,
  clearCachedProfilePhotoUrl,
  getProfilePhotoEpoch,
  invalidateProfilePhotoFetches,
} from "../utils/profilePhoto";
import {
  isBlankValue,
  showFieldErrors,
} from "../utils/formFieldValidation";
import { billingPostalCodeForApi } from "../utils/billingPayload";

const EMPTY_ADDRESS: DataSendI = {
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
};

const EMPTY_BILLING: FacturacionI = {
  codePostal: 0,
  state: "",
  city: "",
  CFDI: "",
  companyName: "",
  methodPay: "",
  rfc: "",
  taxRegimen: "",
  country: "México",
};

type AddressFieldKey =
  | "street"
  | "noExt"
  | "codePostal"
  | "cologne"
  | "state"
  | "city"
  | "phone1"
  | "phone2";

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

const usePerfil = () => {
  const { setDataModal, setRutaImgPerfil } = useTheContext();
  const { requestPost, requestGet, requestDelete } = useService();

  const [showLoader, setShowLoader] = useState<boolean>(false);
  const [dataPerfil, setDataPerfil] = useState<{
    email: string;
    name: string;
    lastname: string;
  }>({ email: "", name: "", lastname: "" });
  const [showLineaProgress, setShowLinearProgress] = useState<boolean>(false);
  const [selectedImageToCrop, setSelectedImageToCrop] = useState<string | null>(null);

  const [dataAddress, setDataAddress] = useState<DataSendI>({ ...EMPTY_ADDRESS });
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [editingBillingId, setEditingBillingId] = useState<number | null>(null);
  const [listsRefreshKey, setListsRefreshKey] = useState(0);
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
    ...EMPTY_BILLING,
  });
  const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
  const [postalCodes2, setPostalCodes2] = useState<PostalCodeLookupI[]>([]);
  const [billingPostalCodeInput, setBillingPostalCodeInput] = useState("");
  const [loadingBillingPostalCode, setLoadingBillingPostalCode] = useState(false);
  const billingPostalLookupIdRef = useRef(0);
  const [loadingDataAddress, setLoadingDataAddress] = useState<boolean>(false);
  const [loadingDataFacturacion, setLoadingDataFacturacion] =
    useState<boolean>(false);
  const submittingAddressRef = useRef(false);
  const submittingBillingRef = useRef(false);
  const [addressFieldErrors, setAddressFieldErrors] = useState<
    Partial<Record<AddressFieldKey, string>>
  >({});
  const [billingFieldErrors, setBillingFieldErrors] = useState<
    Partial<Record<BillingFieldKey, string>>
  >({});
  const uploadingPhotoRef = useRef(false);
  const deletingPhotoRef = useRef(false);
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
          message: `El archivo ${file.name} no estǭ permitido para usarlo como foto de perfil`,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
        return;
      }
      
      const objectUrl = URL.createObjectURL(file);
      setSelectedImageToCrop(objectUrl);
      event.target.value = ""; // clear input
    }
  };

  const handleUploadCroppedImage = async (file: File) => {
    if (uploadingPhotoRef.current || showLoader) return;
    setSelectedImageToCrop(null); // close cropper
    const formData = new FormData();
    formData.append("file", file);

    uploadingPhotoRef.current = true;
    try {
      setShowLinearProgress(true);
      setShowLoader(true);
      const resp = await requestPost(formData, "/user/uploadPhotoUser", {
        suppressErrorModal: true,
      });
      setShowLoader(false);
      setShowLinearProgress(false);
      uploadingPhotoRef.current = false;
      if (resp.status == 200) {
        const uploadedUrl = String(resp.data.data.rutaImg || "").trim();
        setRutaImgPerfil(uploadedUrl);
        const userId = getAuthUserId();
        if (userId && uploadedUrl) {
          setCachedProfilePhotoUrl(userId, uploadedUrl);
        }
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
      uploadingPhotoRef.current = false;
      setShowLoader(false);
      setShowLinearProgress(false);
      setDataModal({
        isOpen: true,
        type: "error",
        title: `Error`,
        message: error?.response?.data?.message || error?.message || "Error al subir la foto",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }
  };

  const cancelCropImage = () => {
    setSelectedImageToCrop(null);
  };

  const handleDeletePhoto = async () => {
    deletingPhotoRef.current = false;
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "¿Eliminar foto de perfil?",
      message: "¿Estás seguro de que deseas eliminar tu foto de perfil actual?",
      confirmLoading: false,
      onClose: () => {
        if (deletingPhotoRef.current) return;
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          confirmLoading: false,
        }));
      },
      onConfirm: async () => {
        if (deletingPhotoRef.current) return;
        deletingPhotoRef.current = true;
        invalidateProfilePhotoFetches();
        setDataModal((prev) => ({
          ...prev,
          confirmLoading: true,
          preventClose: true,
        }));
        try {
          const resp = await requestDelete("/user/deletePhotoUser", {
            suppressErrorModal: true,
          });

          if (resp?.status === 200) {
            setRutaImgPerfil("");
            const userId = getAuthUserId();
            if (userId) clearCachedProfilePhotoUrl(userId);
            setDataModal({
              isOpen: true,
              type: "success",
              title: "Correcto",
              message: "Foto eliminada correctamente",
              confirmLoading: false,
              preventClose: false,
              replaceCurrent: true,
              onClose: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
            return;
          }

          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message: "No se pudo eliminar la foto",
            confirmLoading: false,
            preventClose: false,
            replaceCurrent: true,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } catch (error: any) {
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message:
              error?.response?.data?.message ||
              error?.message ||
              "Error al eliminar la foto",
            confirmLoading: false,
            preventClose: false,
            replaceCurrent: true,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } finally {
          deletingPhotoRef.current = false;
          setShowLoader(false);
          setShowLinearProgress(false);
        }
      },
    });
  };

  const getPhotoUser = async () => {
    const epoch = getProfilePhotoEpoch();
    const userId = getAuthUserId();
    const cachedPhoto = userId ? getCachedProfilePhotoUrl(userId) : "";

    if (cachedPhoto && epoch === getProfilePhotoEpoch()) {
      setRutaImgPerfil(cachedPhoto);
    }

    try {
      const resp = await requestGet("/user/getPhotoUser", true);
      if (epoch !== getProfilePhotoEpoch()) return;

      const rutaImg = resp?.data?.data?.rutaImg;
      if (resp.status === 200) {
        const url = typeof rutaImg === "string" ? rutaImg.trim() : "";
        if (url) {
          setRutaImgPerfil(url);
          if (userId) setCachedProfilePhotoUrl(userId, url);
        } else {
          const liveCache = userId ? getCachedProfilePhotoUrl(userId) : "";
          if (!liveCache) setRutaImgPerfil("");
        }
      }
    } catch {
      if (cachedPhoto && epoch === getProfilePhotoEpoch()) {
        setRutaImgPerfil(cachedPhoto);
      }
    }
  };

  const handleOnChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;

    if (name == "codePostal" && value.length == 5) {
      try {
        const resp = await requestPost(
          { postalCode: value },
          "/geonames/getAddressWithPostalCode",
        );

        if (resp.status == 200) {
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
    setAddressFieldErrors((prev) => {
      const key = name as AddressFieldKey;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const lookupBillingPostalCode = useCallback(
    async (digits: string) => {
      const lookupId = ++billingPostalLookupIdRef.current;
      setLoadingBillingPostalCode(true);

      try {
        const resp = await requestPost(
          { postalCode: digits },
          "/geonames/getAddressWithPostalCode",
          { suppressErrorModal: true },
        );

        if (lookupId !== billingPostalLookupIdRef.current) return;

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
        if (lookupId !== billingPostalLookupIdRef.current) return;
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
        if (lookupId === billingPostalLookupIdRef.current) {
          setLoadingBillingPostalCode(false);
        }
      }
    },
    [requestPost],
  );

  const handleOnChange2 = async (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;

    if (name === "codePostal") {
      const digits = value.replace(/\D/g, "").slice(0, 5);
      setBillingPostalCodeInput(digits);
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
        billingPostalLookupIdRef.current += 1;
        setLoadingBillingPostalCode(false);
        setPostalCodes2([]);
        setDataFacturacion((prev) => ({
          ...prev,
          state: "",
          city: "",
        }));
        return;
      }

      await lookupBillingPostalCode(digits);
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

    const errors: Partial<Record<AddressFieldKey, string>> = {};
    const postal = String(dataAddress.codePostal ?? "").replace(/\D/g, "");
    const phone1 = String(dataAddress.phone1 ?? "").replace(/\D/g, "");
    const phone2 = String(dataAddress.phone2 ?? "").replace(/\D/g, "");

    if (isBlankValue(dataAddress.street)) errors.street = "Ingresa la calle.";
    if (isBlankValue(dataAddress.noExt)) {
      errors.noExt = "Ingresa el número exterior.";
    }
    if (postal.length !== 5) {
      errors.codePostal = "Ingresa un código postal de 5 dígitos.";
    }
    if (isBlankValue(dataAddress.cologne)) {
      errors.cologne = "Selecciona una colonia.";
    }
    if (isBlankValue(dataAddress.state)) {
      errors.state = "Selecciona un estado.";
    }
    if (isBlankValue(dataAddress.city)) {
      errors.city = "Selecciona una ciudad.";
    }
    if (phone1.length !== 10) {
      errors.phone1 = "Ingresa un teléfono de 10 dígitos.";
    }
    if (phone2 && phone2.length !== 10) {
      errors.phone2 = "Ingresa un teléfono de 10 dígitos o déjalo vacío.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setAddressFieldErrors, [
        "street",
        "noExt",
        "codePostal",
        "cologne",
        "state",
        "city",
        "phone1",
        "phone2",
      ], {
        codePostal: "shipping-cp",
        cologne: "shipping-cologne",
        state: "shipping-state",
        city: "shipping-city",
      });
      return;
    }
    setAddressFieldErrors({});

    submittingAddressRef.current = true;
    setLoadingDataAddress(true);

    try {
      const isEditing = editingAddressId != null;
      const payload = isEditing
        ? { ...dataAddress, idAddress: editingAddressId }
        : dataAddress;
      const endpoint = isEditing
        ? "/address/updatedAddress"
        : "/address/registerAddress";

      const resp = await requestPost(payload, endpoint, {
        suppressErrorModal: true,
      });

      submittingAddressRef.current = false;
      setLoadingDataAddress(false);

      if (resp && resp.status == 200) {
        setEditingAddressId(null);
        setDataAddress({ ...EMPTY_ADDRESS });
        setPostalCodes([]);
        setAddressFieldErrors({});
        setListsRefreshKey((prev) => prev + 1);
        setDataModal({
          isOpen: true,
          message: isEditing
            ? "Tu domicilio se actualizó correctamente"
            : "Tu domicilio se creo correctamente",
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
        message: error?.response?.data?.message || "No se pudo guardar la dirección",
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
        CFDI: "cfdi",
        codePostal: "billing-cp",
        state: "billing-state",
        city: "billing-city",
      });
      return;
    }
    setBillingFieldErrors({});

    try {
      submittingBillingRef.current = true;
      setLoadingDataFacturacion(true);

      const isEditing = editingBillingId != null;
      const payload = {
        companyName: dataFacturacion.companyName.trim(),
        rfc: dataFacturacion.rfc.trim(),
        cfdi: dataFacturacion.CFDI,
        taxRegimen: dataFacturacion.taxRegimen,
        methodPay: dataFacturacion.methodPay,
        codePostal: billingPostalCodeForApi(dataFacturacion.codePostal),
        state: dataFacturacion.state,
        city: dataFacturacion.city,
        ...(isEditing ? { idBilling: editingBillingId } : {}),
      };

      const resp = await requestPost(
        payload,
        isEditing ? "/billing/updateBilling" : "/billing/createBilling",
        { suppressErrorModal: true },
      );

      submittingBillingRef.current = false;
      setLoadingDataFacturacion(false);

      if (resp.status == 200) {
        setEditingBillingId(null);
        setDataFacturacion({ ...EMPTY_BILLING });
        setBillingPostalCodeInput("");
        setPostalCodes2([]);
        setBillingFieldErrors({});
        setListsRefreshKey((prev) => prev + 1);
        setDataModal({
          isOpen: true,
          type: "success",
          title: "Correcto",
          message: isEditing
            ? "Datos de facturación actualizados correctamente"
            : "Datos de facturación registrados correctamente",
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
        message: error?.response?.data?.message || "No se pudo guardar la facturación",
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
    event: SyntheticEvent<HTMLSelectElement, Event>
  ) => {
    const { name, value } = event.currentTarget;

    const first = postalCodes?.[0];
    setDataAddress((prev) => ({
      ...prev,
      cologne: name == "cologne" ? value : prev.cologne,
      state: first?.adminName1 || prev.state,
      city: first?.adminName3 || first?.adminName2 || prev.city,
    }));
    setAddressFieldErrors((prev) => {
      const next = { ...prev };
      delete next[name as AddressFieldKey];
      delete next.state;
      delete next.city;
      return next;
    });
  };

  const handleOnSelect2 = async (
    event: SyntheticEvent<HTMLSelectElement, Event>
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
    try {
      const resp = await fetch("/json/catalagoCfdi.json");
      if (resp.status == 200) {
        const data: CatalagosCFDI = await resp.json();
        setCatalagoCFDI(data);
      } else {
        setCatalagoCFDI(null);
      }
    } catch {
      setCatalagoCFDI(null);
    }
  };

  const loadProfileFromStorage = () => {
    const profile = getAuthProfile();
    const email = profile.email || "";
    const name = profile.name || "";
    const lastname = profile.lastname || "";

    setDataPerfil({ email, name, lastname });
    return Boolean(email || name || lastname);
  };

  const startEditAddress = useCallback(
    async (address: AddressI) => {
      setEditingAddressId(Number(address.idAddress));
      setAddressFieldErrors({});
      setDataAddress({
        street: address.street || "",
        noExt: address.noExt || "",
        noInt: address.noInt || "",
        codePostal: Number(address.postalCode || 0),
        cologne: address.cologne || "",
        state: address.state || "",
        city: address.city || "",
        phone1: address.phone1 || "",
        phone2: address.phone2 || "",
        country: address.country || "México",
      });

      const cp = String(address.postalCode || "").replace(/\D/g, "");
      if (cp.length === 5) {
        try {
          const resp = await requestPost(
            { postalCode: cp },
            "/geonames/getAddressWithPostalCode",
            { suppressErrorModal: true },
          );
          if (resp?.status === 200) {
            const postalcodes = resp?.data?.data?.postalcodes;
            setPostalCodes(Array.isArray(postalcodes) ? postalcodes : []);
          }
        } catch {
          setPostalCodes([]);
        }
      } else {
        setPostalCodes([]);
      }

      requestAnimationFrame(() => {
        document
          .getElementById("perfil-shipping-form")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    },
    [requestPost],
  );

  const cancelEditAddress = useCallback(() => {
    setEditingAddressId(null);
    setDataAddress({ ...EMPTY_ADDRESS });
    setPostalCodes([]);
    setAddressFieldErrors({});
  }, []);

  const startEditBilling = useCallback(
    async (billing: BillingRecordI) => {
      setEditingBillingId(Number(billing.idBilling));
      setBillingFieldErrors({});
      const cpDigits = String(billing.codePostal ?? "").replace(/\D/g, "");
      setBillingPostalCodeInput(cpDigits);
      setDataFacturacion({
        codePostal: Number(billing.codePostal || 0),
        state: billing.state || "",
        city: billing.city || "",
        CFDI: billing.cfdi || "",
        companyName: billing.companyName || "",
        methodPay: billing.methodPay || "",
        rfc: billing.rfc || "",
        taxRegimen: billing.taxRegimen || "",
        country: billing.country || "México",
      });

      if (cpDigits.length === 5) {
        void lookupBillingPostalCode(cpDigits);
      } else {
        setPostalCodes2([]);
      }

      requestAnimationFrame(() => {
        document
          .getElementById("perfil-billing-form")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    },
    [lookupBillingPostalCode],
  );

  const cancelEditBilling = useCallback(() => {
    setEditingBillingId(null);
    setDataFacturacion({ ...EMPTY_BILLING });
    setBillingPostalCodeInput("");
    setPostalCodes2([]);
    setBillingFieldErrors({});
  }, []);

  const onRemoveAccount = async () => {
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Eliminación de cuenta",
      message: <RemoveAccountComponent />,
      showActions: false,
      onClose: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: async () => {
        setDataModal((prev) => ({ ...prev, isOpen: true }));
        // setDataModal((prev) => ({
        //   ...prev,
        //   isOpen: true,
        //   type: "info",
        //   title: "Ingresa tu contraseña",
        //   message: <RemoveAccountComponent />,
        //   showActions: false,
        //   onClose: () => {
        //     // setDataModal((prev) => ({ ...prev, isOpen: false }));
        //   },
        //   onConfirm: () => {
        //     // setDataModal((prev) => ({ ...prev, isOpen: false }));
        //   },
        // }));
        // setLoadingRemoveAccount(true);
      },
    });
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
    onRemoveAccount,
    setDataPerfil,
    onChangeUploadPhoto,
    handleUploadCroppedImage,
    cancelCropImage,
    handleDeletePhoto,
    selectedImageToCrop,
    getPhotoUser,
    handleOnChange,
    handleOnChange2,
    onSubmit,
    onSubmit2,
    setDataAddress,
    handleOnSelect,
    handleOnSelect2,
    getCatalagoCfdi,
    loadProfileFromStorage,
    addressFieldErrors,
    billingFieldErrors,
    billingPostalCodeInput,
    loadingBillingPostalCode,
    editingAddressId,
    editingBillingId,
    listsRefreshKey,
    startEditAddress,
    cancelEditAddress,
    startEditBilling,
    cancelEditBilling,
  };
};

export default usePerfil;
