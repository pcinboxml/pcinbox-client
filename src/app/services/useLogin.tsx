"use client";

import { LoginI } from "@/app/interfaces/login.interface";
import { useRef, useState } from "react";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import { signIn } from "next-auth/react";
import {
  markGoogleAuthPending,
  persistBffSession,
  setAuthSession,
} from "@/app/utils/authStorage";
import { closeAuthModal } from "@/app/utils/sessionExpiredModal";
import { setCachedProfilePhotoUrl } from "@/app/utils/profilePhoto";
import {
  getGoogleSignInCallbackUrl,
  getPostLoginRedirectPath,
} from "@/app/utils/postLoginRedirect";
import { sanitizeAppRelativePath } from "@/app/utils/safeRedirect";
import {
  EMAIL_REGEX,
  isBlankValue,
  showFieldErrors,
} from "@/app/utils/formFieldValidation";

type UseLoginOptions = {
  returnUrl?: string;
};

const useLogin = (options: UseLoginOptions = {}) => {
  const { returnUrl } = options;
  const [formData, setFormData] = useState<LoginI>({
    email: "",
    password: "",
  });
  const [loadingLogin, setLoadingLogin] = useState<boolean>(false);
  const [loadingLoginGoogle, setLoadingLogingGoogle] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const { requestPost, requestGet } = useService();
  const [showAlert, setShowAlert] = useState<boolean>(false);
  const [messageError, setMessageError] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"email" | "password", string>>
  >({});
  const { setTotalFavorites, setDataModal, setHasToken } = useTheContext();
  const loginRef = useRef(false);
  const googleRef = useRef(false);

  const onSubmit = async (e: any) => {
    e.preventDefault();

    if (
      loginRef.current ||
      googleRef.current ||
      loadingLogin ||
      loadingLoginGoogle
    ) {
      return;
    }

    const emailRegex = EMAIL_REGEX;
    const errors: Partial<Record<"email" | "password", string>> = {};

    if (isBlankValue(formData.email)) {
      errors.email = "Ingresa tu correo electrónico.";
    } else if (!emailRegex.test(formData.email)) {
      errors.email = `El correo ${formData.email} no tiene el formato correcto.`;
    }
    if (isBlankValue(formData.password)) {
      errors.password = "Ingresa tu contraseña.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setFieldErrors, ["email", "password"], {
        email: [
          "navbar-email",
          "navbar-email-mobile",
          "session-expired-email",
          "drawer-login-email",
        ],
        password: [
          "navbar-password",
          "navbar-password-mobile",
          "session-expired-password",
          "drawer-login-password",
        ],
      });
      return;
    }
    setFieldErrors({});

    loginRef.current = true;
    setLoadingLogin(true);

    try {
      const res = await requestPost(formData, "/user/login");
      setLoadingLogin(false);
      loginRef.current = false;

      if (res && res.status == 200) {
        const data = await res.data;
        const idUser = data?.data?.idUser || data?.idUser;
        const rawToken = String(data?.data?.token || data?.token || "").trim();
        if (rawToken) {
          await persistBffSession(rawToken);
        }

        setAuthSession({
          idUser,
          email: formData?.email || "",
          name: data?.data?.name || "",
          lastname: data?.data?.lastname || "",
          authGoogle: false,
        });
        setTotalFavorites(data?.data?.totalFavorites);
        setHasToken(true);
        closeAuthModal(setDataModal);
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          children: undefined,
        }));

        try {
          const photoResp = await requestGet("/user/getPhotoUser", true);
          const photoUrl = String(photoResp?.data?.data?.rutaImg ?? "").trim();
          if (photoUrl && idUser) {
            setCachedProfilePhotoUrl(idUser, photoUrl);
          }
        } catch {
          // La foto se cargará en el siguiente render vía useProfilePhotoSync
        }

        window.location.href = sanitizeAppRelativePath(
          returnUrl || getPostLoginRedirectPath(),
        );
      } else {
        setShowAlert(true);
        setMessageError(
          res?.data?.message ||
            "No pudimos iniciar sesión. Verifica tu correo y contraseña.",
        );
      }
    } catch (error: any) {
      console.log(error);
      setShowAlert(true);

      loginRef.current = false;
      setLoadingLogin(false);
      setMessageError(
        error?.response?.data?.message ||
          error?.message ||
          "Error interno del servidor",
      );
    }
  };

  const onLoginGoogle = async (callbackUrlParam?: string) => {
    if (
      loginRef.current ||
      googleRef.current ||
      loadingLogin ||
      loadingLoginGoogle
    ) {
      return;
    }

    googleRef.current = true;
    setLoadingLogingGoogle(true);
    document.cookie = "mode=login; path=/";
    markGoogleAuthPending();

    const callbackUrl = callbackUrlParam ?? getGoogleSignInCallbackUrl();

    try {
      await signIn("google", {
        redirect: true,
        callbackUrl,
      });
    } finally {
      googleRef.current = false;
      setLoadingLogingGoogle(false);
    }
  };

  const updateFormData: typeof setFormData = (updater) => {
    setFormData(updater);
    setFieldErrors({});
  };

  const closeAlert = () => {
    setShowAlert(false);
    setMessageError("");
  };

  return {
    formData,
    loadingLogin,
    showPassword,
    showAlert,
    messageError,
    loadingLoginGoogle,
    onSubmit,
    setFormData: updateFormData,
    setShowPassword,
    closeAlert,
    onLoginGoogle,
    fieldErrors,
  };
};

export default useLogin;
