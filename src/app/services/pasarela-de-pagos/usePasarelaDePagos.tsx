"use client";
import axios from "axios";
import { useTheContext } from "../globalContext";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useRef } from "react";
import { publicEnv } from "@/app/config/env";
import { getAuthToken } from "@/app/utils/authStorage";
import { sanitizeErrorMessage } from "../../utils/errorSanitizer";
import {
  canAdjustCheckoutProductsOnPath,
  tryOpenStockShortageModal,
} from "@/app/utils/openStockShortageModal";
import { beginNavigationLoader } from "@/app/components/UI/GlobalLoader/navigationLoader";
import {
  resolveCheckoutMode,
  resolveCheckoutProducts,
} from "@/app/utils/checkoutStorage";
import useStorage from "../useStorage";
import ProductI from "@/app/interfaces/products/product.interface";

const usePasarelaDePagos = () => {
  const { setDataModal, dataCart, buyNowProduct, setHttpLoadingCount } = useTheContext();
  const { checkoutMode } = useStorage();
  const pathName = usePathname();
  const router = useRouter();

  const productsRef = useRef<ProductI[]>([]);
  productsRef.current = resolveCheckoutProducts(
    resolveCheckoutMode(checkoutMode, buyNowProduct, dataCart),
    buyNowProduct,
    dataCart,
  );

  const api = useMemo(() => {
    const instance = axios.create({
      baseURL: publicEnv.apiUrlPagos,
    });

    instance.interceptors.response.use(
      (response) => response,
      (er) => {
        if (er.response?.status != 401) {
          const rawMessage =
            er.response?.data?.message ||
            er?.message ||
            "Error interno del servidor";

          const opened = tryOpenStockShortageModal({
            setDataModal,
            message: String(rawMessage),
            products: productsRef.current,
            onReviewProducts: canAdjustCheckoutProductsOnPath(pathName)
              ? undefined
              : () => {
                  if (beginNavigationLoader()) {
                    setHttpLoadingCount((count) => count + 1);
                  }
                  router.push("/confirma-productos");
                },
          });

          if (!opened) {
            setDataModal({
              isOpen: true,
              message: sanitizeErrorMessage(rawMessage),
              title: "Error",
              onClose: () => {
                setDataModal((prev) => ({
                  ...prev,
                  isOpen: false,
                }));
              },
              onConfirm: async () => {
                setDataModal((prev) => ({
                  ...prev,
                  isOpen: false,
                }));
              },
              type: "error",
            });
          }
        }

        return Promise.reject(er);
      },
    );

    return instance;
  }, [pathName, setDataModal, router]);

  const requestGetPagos = async (endpoint: string, blob: boolean = false) => {
    try {
      const resp = await api.get(endpoint, {
        headers: {
          Authorization: `Bearer ${getAuthToken() ?? ""}`,
        },
        responseType: blob ? "blob" : undefined,
      });
      return resp;
    } catch (error: any) {
      if (error?.response?.status === 401) {
        setDataModal({
          isOpen: true,
          message: "Tu sesión expiró, debes iniciar sesión nuevamente.",
          title: "Sesión expirada",

          onClose: () => {
            setDataModal((prev) => ({
              ...prev,
              isOpen: false,
            }));
          },

          onConfirm: async () => {
            setDataModal((prev) => ({
              ...prev,
              isOpen: false,
            }));
          },

          type: "info",
        });
      }
      throw error;
    }
  };

  const requestPostPagos = async (data: any, endpoint: string) => {
    try {
      const resp = await api.post(endpoint, data, {
        headers: {
          Authorization: `Bearer ${getAuthToken() ?? ""}`,
        },
      });
      return resp;
    } catch (error: any) {
      if (error?.response?.status === 401) {
        setDataModal({
          isOpen: true,
          message: "Tu sesión expiró, debes iniciar sesión nuevamente.",
          title: "Sesión expirada",

          onClose: () => {
            setDataModal((prev) => ({
              ...prev,
              isOpen: false,
            }));
          },

          onConfirm: async () => {
            setDataModal((prev) => ({
              ...prev,
              isOpen: false,
            }));
          },

          type: "info",
        });
      }
      throw error;
    }
  };

  return {
    requestGetPagos,
    requestPostPagos,
  };
};

export default usePasarelaDePagos;
