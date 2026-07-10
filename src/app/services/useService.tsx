"use client";

import axios from "axios";
import { useRouter, usePathname } from "next/navigation";
import { useTheContext } from "./globalContext";
import { signOut } from "next-auth/react";
import ProductI from "../interfaces/products/product.interface";
import {
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import useStorage from "./useStorage";
import { resolveCheckoutProducts, resolveCheckoutMode, setCheckoutMode as persistCheckoutMode } from "../utils/checkoutStorage";
import { checkoutLineStockSignature } from "../utils/catalogLiveSync.utils";
import { resolveProductMaxStock } from "../utils/cartLineHelpers";
import { readCheckoutUiSession } from "../utils/checkoutSessionStorage";
import { clearAuthSession, getAuthToken, getAuthUserId } from "../utils/authStorage";
import { clearCachedProfilePhotoUrl } from "../utils/profilePhoto";
import { publicEnv } from "../config/env";
import {
  handleSessionExpired,
  isAuthPublicEndpoint,
  isSessionExpiredHandled,
} from "../utils/authSessionGuard";
import { isJwtExpired } from "../utils/jwt.utils";

type ApiRequestConfig = {
  suppressErrorModal?: boolean;
};

function checkoutProductsSignature(products: ProductI[]): string {
  return products.map((p) => checkoutLineStockSignature(p)).join("|");
}

const useService = () => {
  const pathName = usePathname();

  const {
    setDataModal,
    dataCart,
    buyNowProduct,
    setDataFavorites,
    setTotalFavorites,
    setRutaImgPerfil,
    setDataCart,
    setHasToken,
  } = useTheContext();
  const { dataCartStorege, checkoutMode, setCheckoutMode, clearAccountCheckoutState } =
    useStorage();
  const [productsToShow, setProductsToShow] = useState<ProductI[] | null>(null);

  const api = useMemo(() => {
    const instance = axios.create({
      baseURL: publicEnv.apiUrl,
    });

    // // ✅ AGREGA TOKEN AUTOMATICAMENTE
    // instance.interceptors.request.use(
    //   (config) => {
    //     if (typeof window !== "undefined") {
    //       const token = localStorage.getItem("token");

    //       if (token) {
    //         config.headers.Authorization = `Bearer ${token}`;
    //       }
    //     }

    //     return config;
    //   },
    //   (error) => Promise.reject(error),
    // );

    // ✅ MANEJO DE ERRORES
    instance.interceptors.response.use(
      (response) => response,
      (er) => {
        // if (
        //   pathName != "/" &&
        //   pathName != "/principal" &&
        //   pathName != "/forgotpassword" &&
        //   er.response?.status == 401
        // ) {
        //   setDataModal({
        //     isOpen: true,
        //     message: "Tu sesión expiró, debes iniciar sesión nuevamente.",
        //     title: "Sesión expirada",

        //     onClose: () => {
        //       setDataModal((prev) => ({
        //         ...prev,
        //         isOpen: false,
        //       }));
        //     },

        //     onConfirm: async () => {
        //       setDataModal((prev) => ({
        //         ...prev,
        //         isOpen: false,
        //       }));
        //     },

        //     type: "info",
        //   });
        // } else

        const suppressErrorModal = Boolean(
          (er.config as ApiRequestConfig | undefined)?.suppressErrorModal,
        );

        if (!suppressErrorModal && er.response?.status != 401) {
          setDataModal({
            isOpen: true,
            message:
              er.response?.data.message ||
              er?.message ||
              "Error interno del servidor",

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

        // ✅ IMPORTANTE
        return Promise.reject(er);
      },
    );

    return instance;
  }, [pathName, setDataModal]);

  const router = useRouter();

  const requestPost = useCallback(
    async (
      data: any,
      endPoint: string,
      options: ApiRequestConfig = {},
    ) => {
      const isPublic = isAuthPublicEndpoint(endPoint);

      if (isSessionExpiredHandled() && !isPublic) {
        throw new Error("Sesión expirada");
      }

      try {
        const res = await api.post(endPoint, data, {
          headers: {
            Authorization: `Bearer ${getAuthToken() ?? ""}`,
          },
          suppressErrorModal: options.suppressErrorModal,
        } as ApiRequestConfig & { headers: Record<string, string> });
        return res;
      } catch (error: any) {
        if (error?.response?.status === 401) {
          const token = getAuthToken();
          if (!isPublic && (!token || isJwtExpired(token))) {
            handleSessionExpired({ setDataModal, setHasToken });
          }
        } else if (!options.suppressErrorModal) {
          setDataModal({
            isOpen: true,
            message:
              error?.response?.data?.message ||
              error?.message ||
              "Error interno del servidor",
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

            type: "info",
          });
        }

        throw error;
      }
    },
    [api, setDataModal, setHasToken],
  );

  const requestGet = useCallback(async (
    endPoint: string,
    showErrorModal: boolean = true,
  ) => {
    if (isSessionExpiredHandled()) {
      throw new Error("Sesión expirada");
    }

    try {
      const res = await api.get(endPoint, {
        headers: {
          Authorization: `Bearer ${getAuthToken() ?? ""}`,
        },
        suppressErrorModal: !showErrorModal,
      } as ApiRequestConfig & { headers: Record<string, string> });

      return res;
    } catch (error: any) {
      if (error?.response?.status === 401) {
        const token = getAuthToken();
        if (!token || isJwtExpired(token)) {
          handleSessionExpired({ setDataModal, setHasToken });
        }
      } else if (showErrorModal) {
        setDataModal({
          isOpen: true,
          message:
            error?.response?.data?.message ||
            error?.message ||
            "Error interno del servidor",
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

          type: "info",
        });
      }
      throw error;
    }
  }, [api, setDataModal, setHasToken]);

  const requestDelete = useCallback(async (endPoint: string) => {
    if (isSessionExpiredHandled()) {
      throw new Error("Sesión expirada");
    }

    try {
      const res = await api.delete(endPoint, {
        headers: {
          Authorization: `Bearer ${getAuthToken() ?? ""}`,
        },
      });
      return res;
    } catch (error: any) {
      if (error?.response?.status === 401) {
        const token = getAuthToken();
        if (!token || isJwtExpired(token)) {
          handleSessionExpired({ setDataModal, setHasToken });
        }
      } else {
        setDataModal({
          isOpen: true,
          message:
            error?.response?.data?.message ||
            error?.message ||
            "Error interno del servidor",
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

          type: "info",
        });
      }
      throw error;
    }
  }, [api, setDataModal, setHasToken]);

  const onRouterLink = (route: string): void => {
    try {
      // const isDetails = route.startsWith("/detailsProduct/");

      router.prefetch(route);
      router.push(
        route,
        { scroll: false }, // true -> scroll top, false -> mantener
      );
    } catch (error) {
      setDataModal({
        isOpen: true,
        title: "Error",
        type: "error",
        message: "Error navegando a la ruta " + route,
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      console.error("Error navegando a la ruta:", error);
    }
  };

  const onRouterHref = (route: string, blank: boolean): void => {
    if (blank) {
      window.open(route, "_blank");
    } else {
      window.location.href = route;
    }
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    }).format(value);

  const handleGetAuth = async (setHasToken: any) => {
    try {
      const resp = await requestGet("/auth/getAuth", false);
      if (resp && resp.status == 200) {
        setHasToken(true);
      }
    } catch (error) {
      setHasToken(false);
    }
  };

  const Logout = () => {
    setDataModal({
      isOpen: true,
      message: "¿Seguro que deseas cerrar sesión?",
      title: "Cerrar Sesión",
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: async () => {
        const userId = getAuthUserId();
        if (userId) clearCachedProfilePhotoUrl(userId);
        clearAccountCheckoutState();
        await signOut({ redirect: false });
        clearAuthSession();
        setRutaImgPerfil("");
        window.location.href = "/principal";
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      type: "info",
    });
  };

  const isTokenExpired = (token: string): boolean => {
    try {
      const payloadBase64 = token.split(".")[1];
      const decodedPayload = JSON.parse(atob(payloadBase64)) as {
        email: string;
        idUser: string;
        rol: string;
        iat: number;
        exp: number;
      };

      const currentTime = Math.floor(Date.now() / 1000);
      return decodedPayload.exp < currentTime;
    } catch (error) {
      console.log("error al detectar expiracion del token");
      return true;
    }
  };

  const groupById = (items: any[]): any[] => {
    const map = new Map<number, any>();

    items.forEach((item) => {
      const existingGroup = map.get(item.idOrder);

      if (existingGroup) {
        // Buscar si ya existe ese producto en el grupo
        const existingProduct = existingGroup.products.find(
          (p: any) => p.idProduct === item.idProduct,
        );

        if (existingProduct) {
          existingProduct.quantity += item.quantity;
        } else {
          existingGroup.products.push({ ...item });
        }
      } else {
        map.set(item.idOrder, {
          idOrder: item.idOrder,
          userId: item.userId,
          totalSales: item.totalSales,
          totalAmount: item.totalAmount,
          pay_method: item.pay_method,
          createdAt: item.createdAt,
          status: item.status,
          statusEnvio: item.statusEnvio,
          paidAtOxxo: item.paidAtOxxo,
          shipping_method: item.shipping_method,
          stripePaymentIntentId: item.stripePaymentIntentId,
          street: item.street,
          noExt: item.noExt,
          noInt: item.noInt,
          cologne: item.cologne,
          city: item.city,
          state: item.state,
          country: item.country,
          idShipment: item.idShipment,
          updatedAt: item.updatedAt,
          products: [{ ...item }],
        });
      }
    });

    return Array.from(map.values());
  };

  function calcPesoPaquete(
    products: ProductI[],
    storeId: any,
    tipoEnvio: "terrestre" | "aereo" = "terrestre",
  ) {
    const FACTOR = tipoEnvio === "aereo" ? 6000 : 5000;

    if (typeof window === "undefined") {
      return calcularTodos(products, FACTOR, storeId);
    }

    const uiSession = readCheckoutUiSession();
    const optionEnvio = uiSession.optionEnvio;

    if (!optionEnvio || !Object.keys(optionEnvio).length) {
      return calcularTodos(products, FACTOR, storeId);
    }

    const valores = Object.entries(optionEnvio).flatMap(
      ([key, value]) => {
        if (value !== "paqueteexpress") return [];

        const [idProduct] = key.split("-");

        return products
          .filter((product) => Number(product.idProduct) === Number(idProduct))
          .map((product) => {
            const pesoVolumetrico =
              (product.largo * product.width * product.height) / FACTOR;

            return {
              idProduct: product.idProduct,
              pesoVolumetrico:
                Number(pesoVolumetrico.toFixed(2)) *
                Number(product.quantity ?? 1),
            };
          });
      },
    );

    // Si optionEnvio existe pero no tiene paqueteexpress → fallback
    return valores.length ? valores : calcularTodos(products, FACTOR, storeId);
  }

  function calcularTodos(products: ProductI[], factor: number, storeId: any) {
    return products && products.length > 0
      ? products.map((product) => {
          const pesoVolumetrico =
            (product.largo * product.width * product.height) / factor;

          return {
            idProduct: product.idProduct,
            storeId: storeId,
            pesoVolumetrico:
              Number(pesoVolumetrico.toFixed(2)) *
              Number(product.quantity ?? 1),
          };
        })
      : [];
  }

  const tarifasPaqueteExpress = [
    { max: 5, price: 303 }, // 1 a 5 kg
    { max: 10, price: 329 }, // 6 a 10 kg
    { max: 15, price: 396 }, // 11 a 15 kg
  ];

  function calcularPrecioPorVolumen(volumenCm3: number) {
    const factorConversion = 5000;
    const pesoVolumetrico = Math.ceil(volumenCm3 / factorConversion);

    const tarifa = tarifasPaqueteExpress.find((t) => pesoVolumetrico <= t.max);

    return {
      tarifa,
      pesoVolumetrico,
      excede: !tarifa,
    };
  }

  // const cartItems = dataCartStorege?.length > 0 ? dataCartStorege : dataCart;
  // const cartItems = dataCart;

  const cartItems = useMemo(() => {
    const mode = resolveCheckoutMode(checkoutMode, buyNowProduct, dataCart);
    return resolveCheckoutProducts(mode, buyNowProduct, dataCart);
  }, [checkoutMode, buyNowProduct, dataCart]);

  const totalPrice = useMemo(() => {
    const total = cartItems
      ? cartItems
          .filter((itemF) => resolveProductMaxStock(itemF) > 0)
          .map((item) => Number(item.price) * item.quantity)
          .reduce((sum, current) => sum + current, 0)
      : 0;

    return Math.round((total + Number.EPSILON) * 100) / 100;
  }, [cartItems]);

  const updateURL = (routeProp: string, params: Record<string, any>) => {
    if (!routeProp.startsWith("/result-search-category")) return;

    // Solo serializar claves con valor no-vacío para mantener URLs limpias.
    // Las claves base de la ruta (idProduct, name, categoryId, single) se
    // incluyen siempre para preservar el contexto de búsqueda.
    const baseKeys: (keyof typeof params)[] = [
      "idProduct",
      "name",
      "categoryId",
      "single",
    ];

    const query = new URLSearchParams();

    // Agregar claves base (siempre presentes aunque estén vacías, para evitar
    // que desaparezcan al reemplazar la URL)
    baseKeys.forEach((key) => {
      if (params[key] != null && params[key] !== "") {
        query.set(key, String(params[key]));
      }
    });

    // Agregar el resto de parámetros solo si tienen valor significativo
    Object.entries(params).forEach(([key, value]) => {
      if (baseKeys.includes(key)) return; // ya procesada arriba
      if (value == null || value === "" || value === 0 || value === "0") return;
      query.set(key, String(value));
    });

    const nextQuery = `?${query.toString()}`;
    if (typeof window !== "undefined" && window.location.search === nextQuery) {
      return;
    }
    router.replace(nextQuery, { scroll: false });
  };

  useEffect(() => {
    const mode = resolveCheckoutMode(checkoutMode, buyNowProduct, dataCart);
    const products = resolveCheckoutProducts(mode, buyNowProduct, dataCart);

    setProductsToShow(products.length ? products : null);

    if (checkoutMode !== mode) {
      setCheckoutMode(mode);
      return;
    }

    persistCheckoutMode(mode);
  }, [buyNowProduct, dataCart, checkoutMode, setCheckoutMode]);

  // const returnUrl = useMemo((): string => {
  //   const queryString = searchParams.toString();
  //   return queryString ? `${pathName}?${queryString}` : pathName;
  // }, [pathName, searchParams]);

  const handleToggleFavorites = async (
    isFavorite: boolean,
    idProduct: number,
    setData: Dispatch<SetStateAction<ProductI[]>>,
    setDataCopy: Dispatch<SetStateAction<ProductI[]>>,
  ) => {
    if (!isFavorite) {
      // AGREGAR A FAVORITOS
      try {
        const resp = await requestPost(
          { idProduct: Number(idProduct) },
          "/favorites/addFavorites",
        );

        if (resp!.status == 200) {
          const data = await resp!.data;
          setDataFavorites(data.data.data);
          setTotalFavorites((prev) => prev + 1);

          // Actualizar con el idFavorite real del servidor
          const newFavorite = data.data.data?.find(
            (fav: any) => Number(fav.productId) === Number(idProduct),
          );

          const updateWithRealId = (prev: ProductI[]) =>
            prev.map((item: any) => {
              if (Number(item.idProduct) === Number(idProduct)) {
                return {
                  ...item,
                  isFavorite: true,
                  favorites: newFavorite
                    ? [{ idFavorite: newFavorite.idFavorite }]
                    : item.favorites,
                };
              }
              return item;
            });

          setData(updateWithRealId);
          setDataCopy(updateWithRealId);
        } else {
          // REVERTIR si falla
          const revertUpdate = (prev: ProductI[]) =>
            prev.map((item: any) => {
              if (Number(item.idProduct) === Number(idProduct)) {
                return { ...item, isFavorite: false, favorites: [] };
              }
              return item;
            });
          setData(revertUpdate);
          setDataCopy(revertUpdate);
        }
      } catch (error) {
        // REVERTIR si hay error
        const revertUpdate = (prev: ProductI[]) =>
          prev.map((item: any) => {
            if (Number(item.idProduct) === Number(idProduct)) {
              return { ...item, isFavorite: false, favorites: [] };
            }
            return item;
          });
        setData(revertUpdate);
        setDataCopy(revertUpdate);
        setDataFavorites([]);
      }
    } else {
      // ELIMINAR DE FAVORITOS
      try {
        const resp = await requestPost(
          { idProduct: Number(idProduct) },
          "/favorites/removeFavorites",
        );

        if (resp.status == 200) {
          const data = await resp.data;
          setDataFavorites(data.data.data);
          setTotalFavorites((prev) => prev - 1);

          // Ya se actualizó con optimistic update, aquí confirmamos
          // (no necesita hacer nada extra porque el optimistic ya puso isFavorite: false)

          const updateWithRealId = (prev: ProductI[]) =>
            prev.map((item: any) => {
              if (Number(item.idProduct) === Number(idProduct)) {
                return {
                  ...item,
                  isFavorite: false,
                };
              }
              return item;
            });

          setData(updateWithRealId);
          setDataCopy(updateWithRealId);
        } else {
          // REVERTIR si falla
          // const revertUpdate = (prev: ProductI[]) =>
          //   prev.map((item: any) => {
          //     if (Number(item.idProduct) === Number(idProduct)) {
          //       return {
          //         ...item,
          //         isFavorite: true,
          //         favorites: [{ idFavorite }],
          //       };
          //     }
          //     return item;
          //   });
          // setData(revertUpdate);
          // setDataCopy(revertUpdate);
        }
      } catch (error) {
        // REVERTIR si hay error
        // const revertUpdate = (prev: ProductI[]) =>
        //   prev.map((item: any) => {
        //     if (Number(item.idProduct) === Number(idProduct)) {
        //       return {
        //         ...item,
        //         isFavorite: true,
        //         favorites: [{ idFavorite }],
        //       };
        //     }
        //     return item;
        //   });
        // setData(revertUpdate);
        // setDataCopy(revertUpdate);
      }
    }
  };

  const handleShare = async (url: string) => {
    const shareData: ShareData = { url };

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        if (!navigator.canShare || navigator.canShare(shareData)) {
          await navigator.share(shareData);
          return;
        }
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.name === "AbortError") return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setDataModal({
        title: "Enlace copiado",
        isOpen: true,
        message:
          "El enlace se copió al portapapeles. Pégalo en WhatsApp u otra app para ver la vista previa.",
        type: "success",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } catch (error) {
      console.error("Error al compartir:", error);
      setDataModal({
        title: "No se pudo compartir",
        isOpen: true,
        message: "No fue posible compartir ni copiar el enlace.",
        type: "error",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };
  return {
    //returnUrl,
    handleToggleFavorites,
    groupById,
    requestGet,
    requestPost,
    requestDelete,
    onRouterLink,
    onRouterHref,
    formatCurrency,
    Logout,
    handleGetAuth,
    isTokenExpired,
    tarifasPaqueteExpress,
    totalPrice,
    calcPesoPaquete,
    calcularPrecioPorVolumen,
    updateURL,
    productsToShow,
    handleShare,
  };
};

export default useService;
