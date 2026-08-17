"use client";

import { ChangeEvent, FormEvent, SyntheticEvent, useCallback, useRef, useState } from "react";
import { AddressI } from "../interfaces/address/address.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import {
  CatalagosCFDI,
  DataSendI,
  FacturacionI,
} from "../interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "../interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import RemoveAccountComponent from "../components/removeAccountComponent/RemoveAccountComponent";
import { getAuthUserId } from "../utils/authStorage";
import {
  getCachedProfilePhotoUrl,
  setCachedProfilePhotoUrl,
  clearCachedProfilePhotoUrl,
} from "../utils/profilePhoto";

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
  const [loadingDataAddress, setLoadingDataAddress] = useState<boolean>(false);
  const [loadingDataFacturacion, setLoadingDataFacturacion] =
    useState<boolean>(false);
  const submittingAddressRef = useRef(false);
  const submittingBillingRef = useRef(false);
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
      onClose: () =>
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          confirmLoading: false,
        })),
      onConfirm: async () => {
        if (deletingPhotoRef.current) return;
        deletingPhotoRef.current = true;
        setDataModal((prev) => ({ ...prev, confirmLoading: true }));
        try {
          setShowLinearProgress(true);
          setShowLoader(true);
          const resp = await requestDelete("/user/deletePhotoUser");
          setShowLoader(false);
          setShowLinearProgress(false);

          if (resp.status == 200) {
            setRutaImgPerfil("");
            const userId = getAuthUserId();
            if (userId) {
              setCachedProfilePhotoUrl(userId, "");
            }
            setDataModal({
              isOpen: true,
              type: "success",
              title: "Correcto",
              message: "Foto eliminada correctamente",
              confirmLoading: false,
              onClose: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
          } else {
            deletingPhotoRef.current = false;
            setDataModal((prev) => ({
              ...prev,
              isOpen: false,
              confirmLoading: false,
            }));
          }
        } catch (error: any) {
          deletingPhotoRef.current = false;
          setShowLoader(false);
          setShowLinearProgress(false);
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message:
              error?.response?.data?.message ||
              error?.message ||
              "Error al eliminar la foto",
            confirmLoading: false,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        }
      },
    });
  };

  const getPhotoUser = async () => {
    const userId = getAuthUserId();
    const cachedPhoto = userId ? getCachedProfilePhotoUrl(userId) : "";

    if (cachedPhoto) {
      setRutaImgPerfil(cachedPhoto);
    }

    try {
      const resp = await requestGet("/user/getPhotoUser", true);
      const rutaImg = resp?.data?.data?.rutaImg;
      if (resp.status === 200) {
        const url = typeof rutaImg === "string" ? rutaImg.trim() : "";
        if (url) {
          setRutaImgPerfil(url);
          if (userId) setCachedProfilePhotoUrl(userId, url);
        } else if (!cachedPhoto) {
          setRutaImgPerfil("");
          if (userId) clearCachedProfilePhotoUrl(userId);
        }
      }
    } catch {
      if (cachedPhoto) {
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
  };

  const handleOnChange2 = async (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;

    if (name == "codePostal" && value.length == 5) {
      try {
        const resp = await requestPost(
          { postalCode: value },
          "/geonames/getAddressWithPostalCode",
        );

        if (resp.status == 200) {
          const postalcodes = resp?.data?.data?.postalcodes;
          const list = Array.isArray(postalcodes) ? postalcodes : [];
          setPostalCodes2(list);
          if (list.length > 0) {
            setDataFacturacion((prev) => ({
              ...prev,
              state: list[0].adminName1 || "",
              city: list[0].adminName3 || list[0].adminName2 || "",
            }));
          }
        } else {
          setPostalCodes2([]);
        }
      } catch {
        setPostalCodes2([]);
      }
    } else if (name == "codePostal" && value.length < 5) {
      setPostalCodes2([]);
    }

    setDataFacturacion((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingAddressRef.current || loadingDataAddress) return;

    const excludeKeys = ["noInt", "phone2"];

    const emptyFields = Object.entries(dataAddress)
      .filter(([key, value]) => {
        if (excludeKeys.includes(key)) return false;
        if (key === "codePostal") {
          return value === "" || value === null || value === undefined || Number(value) === 0;
        }
        return value === "" || value === null || value === undefined;
      })
      .map(([key]) => key);

    if (emptyFields.length > 0) {
      setDataModal({
        isOpen: true,
        message: "Completa los campos",
        title: "Error",
        type: "error",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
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

    const excludeKeys = ["noInt", "observations"];

    const emptyFields = Object.entries(dataFacturacion)
      .filter(
        ([key, value]) =>
          !excludeKeys.includes(key) &&
          (value === "" || value === null || value === undefined)
      )
      .map(([key]) => key);

    if (emptyFields.length > 0) {
      setDataModal({
        isOpen: true,
        message: "Completa los campos",
        title: "Error",
        type: "error",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }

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
          codePostal: dataFacturacion.codePostal,
          // cologne: dataFacturacion.cologne,
          state: dataFacturacion.state,
          city: dataFacturacion.city,
          // street: dataFacturacion.street.trim(),
          // noExt: dataFacturacion.noExt.trim(),
          // noInt: dataFacturacion.noInt?.trim(),
          // observations: dataFacturacion.observations.trim(),
        },
        "/billing/createBilling",
        { suppressErrorModal: true },
      );

      submittingBillingRef.current = false;
      setLoadingDataFacturacion(false);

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
    } else {
      const first = postalCodes2?.[0];
      setDataFacturacion((prev) => ({
        ...prev,
        state: first?.adminName1 || prev.state,
        city: first?.adminName3 || first?.adminName2 || prev.city,
      }));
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
    const email = localStorage.getItem("email") || "";
    const name = localStorage.getItem("name") || "";
    const lastname = localStorage.getItem("lastname") || "";

    setDataPerfil({ email, name, lastname });
    return Boolean(email || name || lastname);
  };

  const loadSavedAddressAndBilling = useCallback(async () => {
    try {
      const addressResp = await requestGet("/address/hasAddressUser");
      if (addressResp?.status === 200) {
        const addresses: AddressI[] = addressResp.data?.data?.data || [];
        const primary = addresses[0];
        if (primary) {
          setDataAddress({
            street: primary.street || "",
            noExt: primary.noExt || "",
            noInt: primary.noInt || "",
            codePostal: Number(primary.postalCode || 0),
            cologne: primary.cologne || "",
            state: primary.state || "",
            city: primary.city || "",
            phone1: primary.phone1 || "",
            phone2: primary.phone2 || "",
            country: primary.country || "México",
          });
        }
      }
    } catch {
      /* sin dirección guardada */
    }

    try {
      const billingResp = await requestGet("/billing/getBillingByUser");
      if (billingResp?.status === 200 && billingResp.data?.data?.data) {
        const billing = billingResp.data.data.data;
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
      }
    } catch {
      /* sin facturación guardada */
    }
  }, [requestGet]);

  const onRemoveAccount = async () => {
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Eliminación de cuenta",
      message: (
        <div>
          <RemoveAccountComponent />
        </div>
      ),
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
    loadSavedAddressAndBilling,
  };
};

export default usePerfil;
