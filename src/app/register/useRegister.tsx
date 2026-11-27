"use client";

import { useRef, useState } from "react";
import { RegisterI } from "../interfaces/register.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { signIn } from "next-auth/react";
import { Strength } from "./../interfaces/Strength/strength.interface";
import {
  EMAIL_REGEX,
  isBlankValue,
  showFieldErrors,
} from "../utils/formFieldValidation";
import { getRegisterDeviceId } from "../utils/registerDeviceId";
import { markGoogleAuthPending } from "../utils/authStorage";

const useRegister = () => {
  const [formData, setFormData] = useState<RegisterI>({
    name: "",
    lastname: "",
    email: "",
    lada: "+52",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loadingRegister, setLoadingRegister] = useState<boolean>(false);
  const [loadingRegisterGoogle, setLoadingRegisterGoogle] =
    useState<boolean>(false);
  const [typeStrength, setTypeStrength] = useState<Strength>("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof RegisterI, string>>
  >({});
  const submittingRef = useRef(false);

  const { setDataModal } = useTheContext();
  const { requestPost, onRouterLink } = useService();

  const handleInputChange = (e: any) => {
    const { name, value } = e.target;

    if (name === "password") {
      if (value != "") {
        const hasLetters = /[a-zA-Z]/.test(value);
        const hasNumbers = /\d/.test(value);
        const hasSymbols = /[^a-zA-Z0-9]/.test(value);

        if (value.length >= 10 && hasLetters && hasNumbers && hasSymbols) {
          setTypeStrength("strong");
        } else if (
          value.length >= 6 &&
          ((hasLetters && hasNumbers) || (hasLetters && hasSymbols))
        ) {
          setTypeStrength("medium");
        } else {
          setTypeStrength("weak");
        }
      } else {
        setTypeStrength("");
      }
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setFieldErrors((prev) => {
      if (!prev[name as keyof RegisterI]) return prev;
      const next = { ...prev };
      delete next[name as keyof RegisterI];
      if (name === "password" || name === "confirmPassword") {
        delete next.password;
        delete next.confirmPassword;
      }
      return next;
    });
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (submittingRef.current || loadingRegister) return;

    const errors: Partial<Record<keyof RegisterI, string>> = {};
    if (isBlankValue(formData.name)) errors.name = "Ingresa tu nombre.";
    if (isBlankValue(formData.lastname)) errors.lastname = "Ingresa tus apellidos.";
    if (!/^\d{10}$/.test(formData.phone.trim())) {
      errors.phone = "Ingresa un teléfono de 10 dígitos.";
    }
    if (isBlankValue(formData.email)) {
      errors.email = "Ingresa tu correo electrónico.";
    } else if (!EMAIL_REGEX.test(formData.email)) {
      errors.email = `El correo ${formData.email} no tiene el formato correcto.`;
    }
    if (isBlankValue(formData.password)) {
      errors.password = "Ingresa una contraseña.";
    }
    if (isBlankValue(formData.confirmPassword)) {
      errors.confirmPassword = "Confirma tu contraseña.";
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = "Las contraseñas no coinciden.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setFieldErrors, [
        "name",
        "lastname",
        "phone",
        "email",
        "password",
        "confirmPassword",
      ]);
      return;
    }
    setFieldErrors({});

    submittingRef.current = true;
    setLoadingRegister(true);

    try {
      const res = await requestPost(
        {
          name: formData.name,
          lastname: formData.lastname,
          email: formData.email.trim().toLowerCase(),
          phone: `${formData.lada} ${formData.phone}`,
          password: formData.password,
          deviceId: getRegisterDeviceId(),
        },
        "/user/register",
        { suppressErrorModal: true },
      );
      setLoadingRegister(false);
      submittingRef.current = false;

      if (res.status == 200 && res.data?.needsEmailVerification !== false) {
        const email = formData.email.trim().toLowerCase();
        const verifyPath = `/register/verify-email?email=${encodeURIComponent(email)}`;
        sessionStorage.setItem("registerPendingEmail", email);

        const goToVerifyEmail = () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          onRouterLink(verifyPath);
        };

        setDataModal({
          isOpen: true,
          message:
            res.data?.message ||
            `Enviamos un código de verificación a ${email}. Ingrésalo para crear tu cuenta.`,
          title: "Verifica tu correo",
          type: "success",
          // X, Cancelar o click fuera: mismo destino que Continuar
          onClose: goToVerifyEmail,
          onConfirm: goToVerifyEmail,
        });
      }
    } catch (error: any) {
      submittingRef.current = false;
      setLoadingRegister(false);
      const payload = error?.response?.data;
      const serverMessage =
        payload?.message ||
        "No se pudo iniciar el registro. Intenta de nuevo.";
      const status = error?.response?.status;
      const locked =
        status === 429 ||
        payload?.data?.locked === true ||
        payload?.data?.reason === "fake_email_abuse" ||
        payload?.data?.reason === "code_send_abuse";
      const isEmailBlocked =
        locked ||
        (typeof serverMessage === "string" &&
          (serverMessage.includes("correos temporales") ||
            serverMessage.includes("no parece existir") ||
            serverMessage.includes("no puede recibir") ||
            serverMessage.includes("correos no válidos") ||
            serverMessage.includes("códigos de verificación") ||
            serverMessage.includes("intento")));

      if (isEmailBlocked) {
        showFieldErrors({ email: serverMessage }, setFieldErrors, ["email"]);
      }

      setDataModal({
        isOpen: true,
        message: serverMessage,
        title: locked ? "Registro temporalmente bloqueado" : "Error",
        type: "error",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
    }
  };

  const handleRegisterGoogle = async () => {
    setLoadingRegisterGoogle(true);
    document.cookie = "mode=login; path=/";
    // Antes de redirect: si va después de signIn no alcanza a guardarse.
    markGoogleAuthPending();

    await signIn("google", {
      redirect: true,
      callbackUrl:
        process.env.NODE_ENV === "development"
          ? "http://localhost:3000/principal"
          : "/principal",
    });
    setLoadingRegisterGoogle(false);
  };

  return {
    formData,
    showPassword,
    showConfirmPassword,
    loadingRegister,
    typeStrength,
    loadingRegisterGoogle,
    fieldErrors,
    handleInputChange,
    handleSubmit,
    setShowPassword,
    setShowConfirmPassword,
    handleRegisterGoogle,
  };
};

export default useRegister;
