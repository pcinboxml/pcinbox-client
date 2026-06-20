"use client";

import { LoginI } from "@/app/interfaces/login.interface";
import { FormEvent, useState } from "react";
import useService from "@/app/services/useService";
import { signIn } from "next-auth/react";
import { useTheContext } from "./globalContext";
import { buildAbsoluteReturnUrl } from "@/app/utils/sessionExpiredModal";

type UseLoginOptions = {
  returnUrl?: string;
};

const useLogin = (options?: UseLoginOptions) => {
  const [formData, setFormData] = useState<LoginI>({
    email: "",
    password: "",
  });
  const [loadingLogin, setLoadingLogin] = useState<boolean>(false);
  const [loadingLoginGoogle, setLoadingLogingGoogle] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const { requestPost } = useService();
  const [showAlert, setShowAlert] = useState<boolean>(false);
  const [messageError, setMessageError] = useState<string>("");
  const { setTotalFavorites } = useTheContext();

  const resolveReturnUrl = () =>
    buildAbsoluteReturnUrl(options?.returnUrl);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();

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

        localStorage.setItem("email", formData?.email || "");
        localStorage.setItem("authGoogle", "false");
        localStorage.setItem("token", data?.data?.token || data?.token || "");
        localStorage.setItem("name", data?.data?.name || "");
        localStorage.setItem("lastname", data?.data?.lastname || "");
        localStorage.setItem("idUser", data?.data?.idUser || data?.idUser);
        setTotalFavorites(data?.data?.totalFavorites);
        window.location.href = resolveReturnUrl();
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

  const onLoginGoogle = async (callbackUrl?: string) => {
    setLoadingLogingGoogle(true);
    document.cookie = "mode=login; path=/";
    localStorage.setItem("authGoogle", "true");

    await signIn("google", {
      redirect: true,
      callbackUrl: buildAbsoluteReturnUrl(callbackUrl || options?.returnUrl),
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
