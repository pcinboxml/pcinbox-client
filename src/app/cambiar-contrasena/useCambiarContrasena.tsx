"use client";

import { ChangeEvent, FormEvent, useRef, useState } from "react";
import ChangePasswordI from "../interfaces/changePassword/changePassword.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { Strength } from "./../interfaces/Strength/strength.interface";
import {
  isBlankValue,
  showFieldErrors,
} from "../utils/formFieldValidation";

const useCambiarContrasena = () => {
  const [dataForm, setDataForm] = useState<ChangePasswordI>({
    currentPassword: {
      value: "",
      showPassword: false,
    },
    newPassword: {
      value: "",
      showPassword: false,
    },
    confirmPassword: {
      value: "",
      showPassword: false,
    },
  });

  const [loadingChangePassword, setLoadingChangePassword] =
    useState<boolean>(false);
  const submittingRef = useRef(false);

  const [typeStrength, setTypeStrength] = useState<Strength>("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<
      Record<"currentPassword" | "newPassword" | "confirmPassword", string>
    >
  >({});

  const { setDataModal } = useTheContext();
  const { requestPost } = useService();

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;

    if (name === "newPassword" || name === "confirmPassword") {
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
    setDataForm((prev) => ({
      ...prev,
      [name]: {
        ...prev[name as keyof ChangePasswordI],
        value: value,
      },
    }));
    setFieldErrors((prev) => {
      const key = name as keyof typeof prev;
      const next = { ...prev };
      delete next[key];
      if (name === "newPassword" || name === "confirmPassword") {
        delete next.newPassword;
        delete next.confirmPassword;
      }
      return next;
    });
  };

  const handleShowPassword = (name: keyof ChangePasswordI) => {
    setDataForm((prev) => ({
      ...prev,
      [name]: {
        ...prev[name],
        showPassword: !prev[name].showPassword,
      },
    }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || loadingChangePassword) return;

    const errors: Partial<
      Record<"currentPassword" | "newPassword" | "confirmPassword", string>
    > = {};

    if (isBlankValue(dataForm.currentPassword.value)) {
      errors.currentPassword = "Ingresa tu contraseña actual.";
    }
    if (isBlankValue(dataForm.newPassword.value)) {
      errors.newPassword = "Ingresa la nueva contraseña.";
    }
    if (isBlankValue(dataForm.confirmPassword.value)) {
      errors.confirmPassword = "Confirma la nueva contraseña.";
    } else if (
      dataForm.newPassword.value !== dataForm.confirmPassword.value
    ) {
      errors.confirmPassword = "Las contraseñas no coinciden.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setFieldErrors, [
        "currentPassword",
        "newPassword",
        "confirmPassword",
      ]);
      return;
    }
    setFieldErrors({});

    submittingRef.current = true;
    setLoadingChangePassword(true);

    try {
      const resp = await requestPost(
        {
          currentPassword: dataForm.currentPassword.value,
          newPassword: dataForm.newPassword.value,
        },
        "/user/changePassword",
        { suppressErrorModal: true },
      );
      submittingRef.current = false;
      setLoadingChangePassword(false);

      if (resp && resp.status == 200) {
        setDataModal({
          isOpen: true,
          message: "Contraseña actualizada",
          title: "Correcto",
          onClose: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
          onConfirm: async () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
          type: "success",
        });

        setDataForm({
          currentPassword: {
            value: "",
            showPassword: false,
          },
          newPassword: {
            value: "",
            showPassword: false,
          },
          confirmPassword: {
            value: "",
            showPassword: false,
          },
        });
      }
    } catch (error: any) {
      submittingRef.current = false;
      setLoadingChangePassword(false);
      setDataModal({
        isOpen: true,
        message: error.response.data.message,
        title: "Error",
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: async () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        type: "error",
      });
    }
  };

  return {
    handleInputChange,
    handleShowPassword,
    onSubmit,
    dataForm,
    loadingChangePassword,
    typeStrength,
    fieldErrors,
  };
};

export default useCambiarContrasena;
