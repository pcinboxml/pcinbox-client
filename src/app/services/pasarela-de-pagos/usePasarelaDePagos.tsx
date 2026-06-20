"use client";
import axios from "axios";
import { useTheContext } from "../globalContext";
import { usePathname } from "next/navigation";
import { useCallback, useMemo } from "react";
import { toJsonSafe } from "../../utils/jsonSafe";
import { isTokenExpired } from "../../utils/authToken";
import { openSessionExpiredModal } from "../../utils/sessionExpiredModal";

const defaultApiHeaders = {
  "ngrok-skip-browser-warning": "true",
};

function buildAuthHeader(): Record<string, string> {
  if (typeof window === "undefined") return {};

  const token = localStorage.getItem("token");
  if (!token || isTokenExpired(token)) return {};

  return { Authorization: `Bearer ${token}` };
}

const usePasarelaDePagos = () => {
  const { setDataModal } = useTheContext();
  const pathName = usePathname();

  const api = useMemo(() => {
    const instance = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL_PAGOS,
      headers: defaultApiHeaders,
    });

    instance.interceptors.response.use(
      (response) => response,
      (er) => {
        if (er.response?.status != 401 && !er.config?.silent) {
          setDataModal({
            isOpen: true,
            message:
              er.response?.data.message ||
              er?.message ||
              "Error interno del servidor",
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

        return Promise.reject(er);
      },
    );

    return instance;
  }, [pathName, setDataModal]);

  const requestGetPagos = useCallback(
    async (endpoint: string, blob: boolean = false, silent = false) => {
      try {
        const resp = await api.get(endpoint, {
          headers: buildAuthHeader(),
          responseType: blob ? "blob" : undefined,
          silent,
        } as Parameters<typeof api.get>[1]);
        return resp;
      } catch (error: any) {
        if (error?.response?.status === 401 && !silent) {
          openSessionExpiredModal(setDataModal);
        }
        throw error;
      }
    },
    [api, setDataModal],
  );

  const requestPostPagos = useCallback(
    async (
      data: any,
      endpoint: string,
      options?: { silent?: boolean },
    ) => {
      const isSilent = options?.silent === true;

      try {
        const resp = await api.post(endpoint, toJsonSafe(data), {
          headers: buildAuthHeader(),
          silent: isSilent,
        } as Parameters<typeof api.post>[2]);
        return resp;
      } catch (error: any) {
        if (error?.response?.status === 401 && !isSilent) {
          openSessionExpiredModal(setDataModal);
        }
        throw error;
      }
    },
    [api, setDataModal],
  );

  return {
    requestGetPagos,
    requestPostPagos,
  };
};

export default usePasarelaDePagos;
