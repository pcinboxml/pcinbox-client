"use client";

import { useEffect, useState } from "react";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { clearCheckoutLocalStorage } from "../utils/checkoutStorage";
import { getAuthProfile, getAuthUserId } from "../utils/authStorage";

const useConfigUser = () => {
  const { setDataModal } = useTheContext();
  const { onRouterLink } = useService();

  const [userInfo, setUserInfo] = useState({
    name: "",
    lastname: "",
    email: "",
    idUser: "",
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const profile = getAuthProfile();
    setUserInfo({
      name: profile.name || "",
      lastname: profile.lastname || "",
      email: profile.email || "",
      idUser: getAuthUserId() || "",
    });
  }, []);

  const handleChangePassword = () => {
    onRouterLink("/cambiar-contrasena");
  };

  const handleGoToProfile = () => {
    onRouterLink("/perfil");
  };

  const handleContactSupport = () => {
    window.open("mailto:soporte@pcinbox.com.mx", "_blank");
  };

  const handleResetLocalPreferences = () => {
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Restablecer preferencias locales",
      message:
        "Se limpiarán las preferencias guardadas en este navegador (no afecta tu cuenta ni tus pedidos).",
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => {
        try {
          // Solo conservamos theme; identidad no vive en localStorage.
          const theme = localStorage.getItem("pcinbox-theme");
          clearCheckoutLocalStorage();
          localStorage.removeItem("viewMode");
          localStorage.removeItem("favoritesViewMode");
          localStorage.removeItem("search_history");
          localStorage.removeItem("product");
          [
            "token",
            "idUser",
            "email",
            "name",
            "lastname",
            "authGoogle",
            "phone",
          ].forEach((key) => localStorage.removeItem(key));
          if (theme) localStorage.setItem("pcinbox-theme", theme);
          setDataModal({
            isOpen: true,
            type: "success",
            title: "Listo",
            message: "Preferencias locales restablecidas.",
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } catch {
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message: "No se pudieron restablecer las preferencias.",
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        }
      },
    });
  };

  return {
    userInfo,
    handleChangePassword,
    handleGoToProfile,
    handleContactSupport,
    handleResetLocalPreferences,
  };
};

export default useConfigUser;
