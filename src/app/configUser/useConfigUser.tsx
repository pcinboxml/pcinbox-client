"use client";

import { useEffect, useState } from "react";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { clearCheckoutStorageLocal } from "../utils/checkoutStorage";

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

    setUserInfo({
      name: localStorage.getItem("name") || "",
      lastname: localStorage.getItem("lastname") || "",
      email: localStorage.getItem("email") || "",
      idUser: localStorage.getItem("idUser") || "",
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
          const keysToKeep = [
            "token",
            "idUser",
            "email",
            "name",
            "lastname",
            "authGoogle",
          ];
          const preserved: Record<string, string | null> = {};
          keysToKeep.forEach((key) => {
            preserved[key] = localStorage.getItem(key);
          });
          clearCheckoutStorageLocal();
          localStorage.removeItem("viewMode");
          localStorage.removeItem("search_history");
          localStorage.removeItem("product");
          keysToKeep.forEach((key) => {
            if (preserved[key]) localStorage.setItem(key, preserved[key]!);
          });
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
