"use client";

import { useRef, useState } from "react";
import { RegisterI } from "../interfaces/register.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { signIn } from "next-auth/react";
import { Strength } from "./../interfaces/Strength/strength.interface";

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
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (submittingRef.current || loadingRegister) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const isEmpty = Object.values(formData).some((value) => value.trim() == "");

    if (isEmpty) {
      setDataModal({
        isOpen: true,
        message: "Completa los campos",
        type: "error",
        title: "Error",
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

    if (!emailRegex.test(formData.email)) {
      setDataModal({
        isOpen: true,
        message: `El correo ${formData.email} no tiene el formato correcto`,
        type: "error",
        title: "Error",
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

    if (
      formData.password != formData.confirmPassword ||
      formData.confirmPassword != formData.password
    ) {
      setDataModal({
        isOpen: true,
        message: "Las contraseñas no coinciden",
        title: "Error",
        type: "error",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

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
      setDataModal({
        isOpen: true,
        message:
          error?.response?.data?.message ||
          "No se pudo iniciar el registro. Intenta de nuevo.",
        title: "Error",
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
    localStorage.setItem("authGoogle", "true");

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
    handleInputChange,
    handleSubmit,
    setShowPassword,
    setShowConfirmPassword,
    handleRegisterGoogle,
  };
};

export default useRegister;
