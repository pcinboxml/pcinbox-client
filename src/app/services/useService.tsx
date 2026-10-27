"use client";

import axios from "axios";
import { useRouter, usePathname } from "next/navigation";
import { sanitizeErrorMessage } from "../utils/errorSanitizer";
import { useTheContext } from "./globalContext";
import {
  beginNavigationLoader,
  cancelNavigationLoader,
} from "../components/UI/GlobalLoader/navigationLoader";
import { signOut } from "next-auth/react";
import ProductI from "../interfaces/products/product.interface";
import {
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import useStorage from "./useStorage";
import { resolveCheckoutProducts, resolveCheckoutMode, setCheckoutMode as persistCheckoutMode } from "../utils/checkoutStorage";
import { checkoutLineStockSignature, isCheckoutLineUnavailable } from "../utils/catalogLiveSync.utils";
import { resolveProductMaxStock } from "../utils/cartLineHelpers";
import { readCheckoutUiSession } from "../utils/checkoutSessionStorage";
import { clearAuthSession, getAuthToken, getAuthUserId } from "../utils/authStorage";
import { clearCachedProfilePhotoUrl } from "../utils/profilePhoto";
import { publicEnv } from "../config/env";
import {
  handleSessionExpired,
  isAuthPublicEndpoint,
  isSessionExpiredHandled,
  resetSessionExpiredGuard,
} from "../utils/authSessionGuard";
import { isJwtExpired } from "../utils/jwt.utils";
import {
  canAdjustCheckoutProductsOnPath,
  tryOpenStockShortageModal,
} from "../utils/openStockShortageModal";
import { bypassBeforeUnloadOnce } from "../hooks/useBeforeUnloadGuard";

/** Evita doble click / requests en paralelo al mismo producto. */
const favoriteToggleInFlight = new Set<number>();

type ApiRequestConfig = {
  suppressErrorModal?: boolean;
  headers?: Record<string, string>;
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
    setHttpLoadingCount,
    hasToken,
  } = useTheContext();
  const { dataCartStorege, checkoutMode, setCheckoutMode, clearAccountCheckoutState } =
    useStorage();
  const [productsToShow, setProductsToShow] = useState<ProductI[] | null>(null);
  const router = useRouter();

  const checkoutProductsRef = useRef<ProductI[]>([]);
  checkoutProductsRef.current = resolveCheckoutProducts(
    resolveCheckoutMode(checkoutMode, buyNowProduct, dataCart),
    buyNowProduct,
    dataCart,
  );
  const routerRef = useRef(router);
  routerRef.current = router;

  const api = useMemo(() => {
    const instance = axios.create({
      baseURL: publicEnv.apiUrl,
      // Evita spinners eternos si el API/red se cuelga (p. ej. quitar del carrito).
      timeout: 25_000,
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
        const suppressErrorModal = Boolean(
          (er.config as ApiRequestConfig | undefined)?.suppressErrorModal,
        );

        if (!suppressErrorModal && er.response?.status != 401) {
          const rawMessage =
            er.response?.data?.message ||
            er?.message ||
            "Error interno del servidor";

          const opened = tryOpenStockShortageModal({
            setDataModal,
            message: String(rawMessage),
            products: checkoutProductsRef.current,
            onReviewProducts: canAdjustCheckoutProductsOnPath(pathName)
              ? undefined
              : () => routerRef.current.push("/confirma-productos"),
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

        // ✅ IMPORTANTE
        return Promise.reject(er);
      },
    );

    return instance;
  }, [pathName, setDataModal]);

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
            ...options.headers,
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
          message: sanitizeErrorMessage(
            error?.response?.data?.message ||
            error?.message ||
            "Error interno del servidor"
          ),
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

  const requestDelete = useCallback(async (
    endPoint: string,
    options: ApiRequestConfig = {},
  ) => {
    if (isSessionExpiredHandled()) {
      throw new Error("Sesión expirada");
    }

    try {
      const res = await api.delete(endPoint, {
        headers: {
          Authorization: `Bearer ${getAuthToken() ?? ""}`,
        },
        suppressErrorModal: options.suppressErrorModal,
      } as ApiRequestConfig & { headers: Record<string, string> });
      return res;
    } catch (error: any) {
      if (error?.response?.status === 401) {
        const token = getAuthToken();
        if (!token || isJwtExpired(token)) {
          handleSessionExpired({ setDataModal, setHasToken });
        }
      } else if (!options.suppressErrorModal) {
        setDataModal({
          isOpen: true,
          message: sanitizeErrorMessage(
            error?.response?.data?.message ||
            error?.message ||
            "Error interno del servidor"
          ),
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

  const startRouteLoader = () => {
    if (beginNavigationLoader()) {
      setHttpLoadingCount((count) => count + 1);
    }
  };

  const cancelRouteLoader = () => {
    if (cancelNavigationLoader()) {
      setHttpLoadingCount((count) => Math.max(0, count - 1));
    }
  };

  const onRouterLink = (route: string): void => {
    try {
      const targetPath = (route.split("?")[0] || "/").replace(/\/$/, "") || "/";
      const currentPath = (pathName || "/").replace(/\/$/, "") || "/";
      const targetSearch = route.includes("?")
        ? route.slice(route.indexOf("?"))
        : "";
      const currentSearch =
        typeof window !== "undefined" ? window.location.search : "";

      if (targetPath === currentPath && targetSearch === currentSearch) {
        cancelRouteLoader();
        return;
      }

      startRouteLoader();
      router.prefetch(route);
      router.push(
        route,
        { scroll: false }, // true -> scroll top, false -> mantener
      );
    } catch (error) {
      cancelRouteLoader();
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

  const formatCurrency = (value: number | string | null | undefined) => {
    const amount = Number(value);
    const safe = Number.isFinite(amount) ? amount : 0;
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    }).format(safe);
  };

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
        setDataModal((prev) => ({ ...prev, confirmLoading: true }));
        try {
          const userId = getAuthUserId();
          if (userId) clearCachedProfilePhotoUrl(userId);
          clearAccountCheckoutState();
          await signOut({ redirect: false });
        } catch (error) {
          console.error("Error al cerrar sesión:", error);
        } finally {
          // Siempre limpiar sesión local: el usuario pidió salir.
          clearAuthSession();
          setRutaImgPerfil("");
          setHasToken(false);
          setDataModal((prev) => ({
            ...prev,
            isOpen: false,
            confirmLoading: false,
          }));
          bypassBeforeUnloadOnce();
          window.location.href = "/principal";
        }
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
          .filter((itemF) => !isCheckoutLineUnavailable(itemF))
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
    // Nunca pegarle al API sin sesión: el 401 marca "sesión expirada" y
    // bloquea los siguientes clicks del corazón.
    if (!hasToken || !getAuthToken()) {
      resetSessionExpiredGuard();
      setDataModal({
        title: "Información",
        isOpen: true,
        message: "Necesitas iniciar sesión",
        type: "info",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }

    const productId = Number(idProduct);
    if (!productId || favoriteToggleInFlight.has(productId)) return;
    favoriteToggleInFlight.add(productId);

    const markFavoriteOnLists = (favorite: boolean, idFavorite?: number) => {
      const update = (prev: ProductI[]) =>
        prev.map((item: any) => {
          if (Number(item.idProduct) !== productId) return item;
          return {
            ...item,
            isFavorite: favorite,
            favorites: favorite
              ? [{ idFavorite: idFavorite ?? item.favorites?.[0]?.idFavorite }]
              : [],
          };
        });
      setData(update);
      setDataCopy(update);
    };

    try {
      if (!isFavorite) {
        const resp = await requestPost(
          { idProduct: productId },
          "/favorites/addFavorites",
        );

        if (resp?.status == 200) {
          const payload = resp.data?.data ?? {};
          const favorite = payload.favorite;
          const total = Number(payload.totalFavorites);

          if (favorite) {
            setDataFavorites((prev) => {
              const without = (prev ?? []).filter(
                (item) => Number(item.productId) !== productId,
              );
              return [favorite, ...without].slice(0, 3);
            });
          } else if (Array.isArray(payload.data)) {
            // Compatibilidad con API vieja
            setDataFavorites(payload.data.slice(0, 3));
          }

          if (!Number.isNaN(total)) {
            setTotalFavorites(total);
          } else {
            setTotalFavorites((prev) => prev + 1);
          }

          markFavoriteOnLists(true, Number(favorite?.idFavorite));
        } else {
          markFavoriteOnLists(false);
        }
      } else {
        const resp = await requestPost(
          { idProduct: productId },
          "/favorites/removeFavorites",
        );

        if (resp?.status == 200) {
          const payload = resp.data?.data ?? {};
          const removedId = Number(payload.productId ?? productId);
          const total = Number(payload.totalFavorites);

          if (Array.isArray(payload.data)) {
            setDataFavorites(payload.data);
          } else {
            setDataFavorites((prev) =>
              (prev ?? []).filter(
                (item) => Number(item.productId) !== removedId,
              ),
            );
          }

          if (!Number.isNaN(total)) {
            setTotalFavorites(total);
          } else {
            setTotalFavorites((prev) => Math.max(0, prev - 1));
          }

          markFavoriteOnLists(false);
        }
      }
    } catch {
      markFavoriteOnLists(Boolean(isFavorite));
      setDataModal({
        isOpen: true,
        type: "error",
        title: "No se actualizaron favoritos",
        message:
          "Ocurrió un problema al actualizar favoritos. Revisa tu conexión e intenta de nuevo.",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } finally {
      favoriteToggleInFlight.delete(productId);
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
    startRouteLoader,
    cancelRouteLoader,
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
