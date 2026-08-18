"use client";

import { useRef, useState } from "react";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import {
  EMAIL_REGEX,
  isBlankValue,
  showFieldErrors,
} from "../utils/formFieldValidation";

const useForgotPassword = () => {
  const [loading, setLoading] = useState<boolean>(false);
  const [emailR, setEmailR] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"email", string>>
  >({});
  const submittingRef = useRef(false);

  const { setDataModal } = useTheContext();
  const { requestPost, onRouterLink } = useService();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmailR(e.target.value);
    setFieldErrors((prev) => (prev.email ? {} : prev));
  };

  const handleClick = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submittingRef.current || loading) return;

    const errors: Partial<Record<"email", string>> = {};
    if (isBlankValue(emailR)) {
      errors.email = "Ingresa tu correo electrónico.";
    } else if (!EMAIL_REGEX.test(emailR)) {
      errors.email = `El correo ${emailR} no tiene el formato correcto.`;
    }

    if (errors.email) {
      showFieldErrors(errors, setFieldErrors, ["email"], {
        email: "forgot-password-email",
      });
      return;
    }
    setFieldErrors({});
    submittingRef.current = true;
    setLoading(true);

    try {
      const res = await requestPost(
        { email: emailR },
        "/resetpassword/forgotPassword",
        { suppressErrorModal: true },
      );

      setLoading(false);
      submittingRef.current = false;

      if (res && res.status == 200) {
        setDataModal({
          isOpen: true,
          title: "Correcto",
          type: "success",
          message: res.data.message,
          onClose: () =>
            setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () =>
            setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      }
    } catch (error: any) {
      submittingRef.current = false;
      setLoading(false);
      setDataModal({
        isOpen: true,
        title: "Error",
        type: "error",
        message:
          error?.response?.data?.message ||
          error?.message ||
          "No se pudo enviar el correo de recuperación.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () =>
          setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };

  const handleKeyup = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (submittingRef.current || loading) return;
    if (e.key === "Enter") {
      handleClick();
    }
  };

  return {
    loading,
    handleInputChange,
    emailR,
    handleClick,
    handleKeyup,
    fieldErrors,
  };
};

export default useForgotPassword;
