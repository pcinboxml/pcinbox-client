"use client";

import { LoginI } from "@/app/interfaces/login.interface";
import { useState } from "react";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import { signIn } from "next-auth/react";
import { setAuthSession } from "@/app/utils/authStorage";
import { setCachedProfilePhotoUrl } from "@/app/utils/profilePhoto";
import {
  getGoogleSignInCallbackUrl,
  getPostLoginRedirectPath,
} from "@/app/utils/postLoginRedirect";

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
  const { setTotalFavorites, setDataModal, setHasToken } = useTheContext();

  const onSubmit = async (e: any) => {
    e.preventDefault();

    if (loadingLogin || loadingLoginGoogle) {
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      !formData.email ||
      formData.email == "" ||
      !formData.password ||
      formData.password == ""
    ) {
      return;
    }

    if (!emailRegex.test(formData.email)) {
      setMessageError(
        `El correo ${formData.email} no tiene el formato correcto`,
      );

      return;
    }

    setLoadingLogin(true);

    try {
      const res = await requestPost(formData, "/user/login");
      setLoadingLogin(false);

      if (res && res.status == 200) {
        const data = await res.data;
        const idUser = data?.data?.idUser || data?.idUser;

        setAuthSession({
          token: data?.data?.token || data?.token || "",
          idUser,
          email: formData?.email || "",
          name: data?.data?.name || "",
          lastname: data?.data?.lastname || "",
          authGoogle: false,
        });
        setTotalFavorites(data?.data?.totalFavorites);
        setHasToken(true);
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

        window.location.href = returnUrl || getPostLoginRedirectPath();
      }
    } catch (error: any) {
      console.log(error);
      setShowAlert(true);

      setLoadingLogin(false);
      setMessageError(
        error?.response?.data?.message ||
          error?.message ||
          "Error interno del servidor",
      );
    }
  };

  const onLoginGoogle = async (callbackUrlParam?: string) => {
    if (loadingLogin || loadingLoginGoogle) {
      return;
    }

    setLoadingLogingGoogle(true);
    document.cookie = "mode=login; path=/";
    if (typeof window !== "undefined") {
      sessionStorage.setItem("authGoogle", "true");
    }

    const callbackUrl = callbackUrlParam ?? getGoogleSignInCallbackUrl();

    await signIn("google", {
      redirect: true,
      callbackUrl,
    });
    setLoadingLogingGoogle(false);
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
    setFormData,
    setShowPassword,
    closeAlert,
    onLoginGoogle,
  };
};

export default useLogin;
