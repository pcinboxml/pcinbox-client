"use client";

import {
  createContext,
  useContext,
  useState,
  Dispatch,
  SetStateAction,
  ChangeEvent,
  RefObject,
  useRef,
  useEffect,
  useCallback,
} from "react";
import ProductI from "../interfaces/products/product.interface";
import { FavoritesI } from "../interfaces/favorites/favorites.interface";
import { CardI } from "../interfaces/card/card.interface";
import type { Socket } from "socket.io-client";
import io from "socket.io-client";
import {
  getSocketCronUrl,
  getSocketPagosUrl,
  getSocketProveedorUrl,
} from "../utils/socketConfig";
import { notifyShipmentStatusUpdate } from "../utils/shipmentStatusBus";
import { AddressI } from "../interfaces/address/address.interface";
import { DataSendI } from "../interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "../interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import useService from "./useService";
import useProveedores from "./proveedores/useProveedores";
import { syncCompatibilitySources } from "../utils/compatibilitySources";
import { usePathname } from "next/navigation";
import { getAuthToken } from "../utils/authStorage";
import { jwtDecode } from "jwt-decode";
import {
  CartSummary,
  EMPTY_CART_SUMMARY,
} from "../utils/cartSummary";
import {
  resolveModalUpdate,
  takeNextQueuedModal,
  type ModalSource,
} from "../utils/modalQueue";

type ModalType = "success" | "error" | "warning" | "info";

type NotificationType = "success" | "error" | "warning" | "info";

type SocketType = ReturnType<typeof io>;

export interface ModalData {
  isOpen: boolean;
  onClose: () => void;
  type: ModalType;
  title: string;
  message: string | React.ReactNode;
  onConfirm: () => void | Promise<void>;
  children?: any;
  showActions?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmLoading?: boolean;
  compact?: boolean;
  /** Si true: no cierra con X ni backdrop (p. ej. teléfono obligatorio en checkout). */
  preventClose?: boolean;
  /**
   * Si true y ya hay un modal abierto: reemplázalo en lugar de encolar
   * (p. ej. “sin domicilios” → “Registrar domicilio”).
   */
  replaceCurrent?: boolean;
  /** Origen para cola global (dedupe / crítico / updates). */
  source?: ModalSource;
}

interface NotificationData {
  open: boolean;
  handleClose: () => void;
  type: NotificationType;
  message: string;
}

type DicotechBranch = { idStore: number; name: string };

function resolveDicotechBranches(): DicotechBranch[] {
  return [
    { idStore: 34, name: "santafe" },
    { idStore: 30, name: "leon2" },
  ];
}

interface ContextProps {
  dataModal: ModalData;
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  dataCart: ProductI[];
  setDataCart: Dispatch<SetStateAction<ProductI[]>>;
  buyNowProduct: ProductI | null;
  setBuyNowProduct: Dispatch<SetStateAction<ProductI | null>>;
  priceCart: number;
  setPriceCart: Dispatch<SetStateAction<number>>;
  hasToken: boolean | null;
  setHasToken: Dispatch<SetStateAction<boolean | null>>;
  dataNotification: NotificationData;
  setDataNotification: Dispatch<SetStateAction<NotificationData>>;
  rutaImgPerfil: string;
  setRutaImgPerfil: Dispatch<SetStateAction<string>>;
  dataFavorites: FavoritesI[];
  setDataFavorites: Dispatch<SetStateAction<FavoritesI[]>>;
  totalFavorites: number;
  setTotalFavorites: Dispatch<SetStateAction<number>>;
  selectedCard: string;
  setSelectedCard: Dispatch<SetStateAction<string>>;
  handleSelectedCard: any;
  dataCard: CardI[];
  setDataCard: Dispatch<SetStateAction<CardI[]>>;
  dataProducts: ProductI[];
  setDataProducts: Dispatch<SetStateAction<ProductI[]>>;
  socketPagos: RefObject<SocketType | null>;
  socketPagosReady: boolean;
  socketCron: RefObject<SocketType | null>;
  socketServer: RefObject<SocketType | null>;
  showProductsMenu: boolean;
  setShowProductsMenu: Dispatch<SetStateAction<boolean>>;
  dataUserAddress: AddressI[];
  setDataUserAddress: Dispatch<SetStateAction<AddressI[]>>;
  isEditAddress: {
    edit: boolean;
    idAddress: number;
  };
  setIsEditAddress: Dispatch<
    SetStateAction<{
      edit: boolean;
      idAddress: number;
    }>
  >;
  dataAddress: DataSendI;
  setDataAddress: Dispatch<SetStateAction<DataSendI>>;
  postalCodes: PostalCodeLookupI[];
  setPostalCodes: Dispatch<SetStateAction<PostalCodeLookupI[]>>;
  dataCategories: {
    idCategorie: number;
    name: string;
    providerId: number;
  }[];
  setDataCategories: Dispatch<
    SetStateAction<
      {
        idCategorie: number;
        name: string;
        providerId: number;
      }[]
    >
  >;
  addressByStore: any;
  setAddressByStore: Dispatch<SetStateAction<Record<any, any>>>;
  httpLoadingCount: number;
  setHttpLoadingCount: Dispatch<SetStateAction<number>>;
  cartSummary: CartSummary;
  setCartSummary: Dispatch<SetStateAction<CartSummary>>;
  dicotechBranches: DicotechBranch[];
  setDicotechBranches: Dispatch<SetStateAction<DicotechBranch[]>>;
}

const CreateContext = createContext<ContextProps>({
  dataModal: {
    isOpen: false,
    onClose: () => {},
    type: "success",
    title: "",
    message: "",
    onConfirm: () => {},
    children: undefined,
    showActions: true,
  },
  setDataModal: () => {},
  dataCart: [],
  setDataCart: () => {},
  buyNowProduct: null,
  setBuyNowProduct: () => {},
  priceCart: 0,
  setPriceCart: () => {},
  hasToken: null,
  setHasToken: () => {},
  dataNotification: {
    open: false,
    handleClose: () => {},
    message: "",
    type: "success",
  },
  setDataNotification: () => {},
  rutaImgPerfil: "",
  setRutaImgPerfil: () => {},
  dataFavorites: [],
  setDataFavorites: () => {},
  selectedCard: "",
  setSelectedCard: () => {},
  handleSelectedCard: () => {},
  dataCard: [],
  setDataCard: () => {},
  dataProducts: [],
  setDataProducts: () => {},
  socketPagos: { current: null },
  socketPagosReady: false,
  socketServer: { current: null },
  socketCron: { current: null },
  showProductsMenu: false,
  setShowProductsMenu: () => {},
  dataUserAddress: [],
  setDataUserAddress: () => {},
  isEditAddress: {
    edit: false,
    idAddress: 0,
  },
  setIsEditAddress: () => {},
  dataAddress: {
    street: "",
    noExt: "",
    noInt: "",
    codePostal: 0,
    cologne: "",
    state: "",
    city: "",
    phone1: "",
    phone2: "",
    country: "México",
  },
  setDataAddress: () => {},
  postalCodes: [],
  setPostalCodes: () => {},
  dataCategories: [],
  setDataCategories: () => {},
  addressByStore: 0,
  setAddressByStore: () => {},
  totalFavorites: 0,
  setTotalFavorites: () => {},
  httpLoadingCount: 0,
  setHttpLoadingCount: () => {},
  cartSummary: EMPTY_CART_SUMMARY,
  setCartSummary: () => {},
  dicotechBranches: [],
  setDicotechBranches: () => {},

  // idAddressEnvio: 0,
  // setIdAddressEnvio: () => {},
});

export const GlobalProvider = ({ children }: { children: any }) => {
  const pathName = usePathname();

  //Data para los modales
  const [dataModal, setDataModalState] = useState<ModalData>({
    isOpen: false,
    onClose: () => {},
    type: "success",
    title: "",
    message: "",
    onConfirm: () => {},
    children: undefined,
    showActions: true,
  });

  /**
   * Cola global de modales: un visible a la vez; el resto espera turno.
   * Sesión expirada / login pueden interrumpir (reencolan el actual).
   */
  const setDataModal = useCallback<Dispatch<SetStateAction<ModalData>>>(
    (update) => {
      setDataModalState((previous) => {
        const next =
          typeof update === "function" ? update(previous) : update;
        return resolveModalUpdate(previous, next);
      });
    },
    [],
  );

  // Al cerrar → abrir el siguiente de la cola.
  useEffect(() => {
    if (dataModal.isOpen) return;

    const next = takeNextQueuedModal();
    if (!next?.isOpen) return;

    setDataModalState(next);
  }, [dataModal.isOpen]);

  const { requestGet } = useService();
  const { requestGetProveedor } = useProveedores();

  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [dataCart, setDataCart] = useState<ProductI[]>([]);
  const [buyNowProduct, setBuyNowProduct] = useState<ProductI | null>(null);
  const [dataFavorites, setDataFavorites] = useState<FavoritesI[]>([]);
  const [priceCart, setPriceCart] = useState<number>(0);
  const [dataNotification, setDataNotification] = useState<NotificationData>({
    open: false,
    handleClose: () => {},
    message: "",
    type: "success",
  });

  const [rutaImgPerfil, setRutaImgPerfil] = useState<string>("");
  const [selectedCard, setSelectedCard] = useState<string>("");
  const [dataCard, setDataCard] = useState<CardI[]>([]);
  const [dataProducts, setDataProducts] = useState<ProductI[]>([]);

  const handleSelectedCard = (event: ChangeEvent<HTMLInputElement>) => {
    setSelectedCard(event.target.value);
  };

  const socketServer = useRef<SocketType | null>(null);
  const socketPagos = useRef<SocketType | null>(null);
  const socketCron = useRef<SocketType | null>(null);
  const [socketPagosReady, setSocketPagosReady] = useState(false);

  const [showProductsMenu, setShowProductsMenu] = useState(false);
  const [dataUserAddress, setDataUserAddress] = useState<AddressI[]>([]);
  const [isEditAddress, setIsEditAddress] = useState({
    edit: false,
    idAddress: 0,
  });
  const [addressByStore, setAddressByStore] = useState<Record<any, any>>({});

  const [dataAddress, setDataAddress] = useState<DataSendI>({
    street: "",
    noExt: "",
    noInt: "",
    codePostal: 0,
    cologne: "",
    state: "",
    city: "",
    phone1: "",
    phone2: "",
    country: "México",
  });

  const [dataCategories, setDataCategories] = useState<
    {
      idCategorie: number;
      name: string;
      providerId: number;
    }[]
  >([]);

  useEffect(() => {
    syncCompatibilitySources(dataCart, dataCategories);
  }, [dataCart, dataCategories]);

  const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
  const [totalFavorites, setTotalFavorites] = useState<number>(0);
  const [httpLoadingCount, setHttpLoadingCount] = useState(0);
  const [cartSummary, setCartSummary] =
    useState<CartSummary>(EMPTY_CART_SUMMARY);
  const [dicotechBranches, setDicotechBranches] = useState<DicotechBranch[]>(
    () => resolveDicotechBranches(),
  );

  useEffect(() => {
    const controller = new AbortController();

    // const getListProducts = async () => {
    //   try {
    //     const res = await fetch(
    //       `${process.env.NEXT_PUBLIC_API_URL_PROVEEDOR}/getAllProduct`,
    //       { signal: controller.signal },
    //     );
    //     const data = await res.json();
    //     setDataProducts(data.data);
    //   } catch (error: any) {
    //     if (error.name !== "AbortError") {
    //       console.error(error);
    //     }
    //   }
    // };

    // Preview navbar: solo 3 items. El listado de /favorites
    // se pagina en useFavoritesPagedList.
    if (hasToken === null) return;

    if (!hasToken) {
      setDataFavorites([]);
      return;
    }

    const handleGetFavoritesPreview = async () => {
      try {
        const resp = await requestGet(
          "/favorites/getFavoritesUser?page=1&limit=3",
          false,
        );
        if (resp.status === 200) {
          setDataFavorites(resp.data.data.data ?? []);
        }
      } catch {
        setDataFavorites([]);
      }
    };

    void handleGetFavoritesPreview();

    return () => {
      controller.abort();
    };
  }, [hasToken]);
  useEffect(() => {
    const getDataCategories = async () => {
      try {
        const resp = await requestGetProveedor("/getAllCategoriPrincipal");
        if (resp.status === 200) {
          setDataCategories(resp.data.data.data);
        }
      } catch {
        setDataCategories([]);
      }
    };

    getDataCategories();
  }, []);

  useEffect(() => {
    const isDev = process.env.NODE_ENV === "development";
    const socketOptions = {
      reconnection: true,
      reconnectionAttempts: isDev ? 3 : Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 8000,
      timeout: 15000,
    };

    const proveedorUrl = getSocketProveedorUrl();
    if (proveedorUrl) {
      socketServer.current?.disconnect();
      socketServer.current = io(proveedorUrl, socketOptions);
    }

    return () => {
      socketServer.current?.disconnect();
      socketServer.current = null;
    };
  }, []);

  useEffect(() => {
    const isDev = process.env.NODE_ENV === "development";
    const cronUrl = getSocketCronUrl();
    if (!cronUrl) return;

    const socketOptions = {
      reconnection: true,
      reconnectionAttempts: isDev ? 3 : Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 8000,
      timeout: 15000,
    };

    socketCron.current?.disconnect();
    socketCron.current = io(cronUrl, socketOptions);

    return () => {
      socketCron.current?.disconnect();
      socketCron.current = null;
    };
  }, []);

  // Pasarela (8009): solo con sesión activa — evita ERR_CONNECTION_REFUSED al navegar sin login.
  useEffect(() => {
    const isDev = process.env.NODE_ENV === "development";
    const pagosUrl = getSocketPagosUrl();

    if (!hasToken || !pagosUrl) {
      socketPagos.current?.disconnect();
      socketPagos.current = null;
      setSocketPagosReady(false);
      return;
    }

    const socketOptions = {
      reconnection: !isDev,
      reconnectionAttempts: isDev ? 0 : Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 8000,
      timeout: 15000,
    };

    socketPagos.current?.disconnect();
    const socket = io(pagosUrl, socketOptions);
    socketPagos.current = socket;

    const handleConnectError = () => {
      if (!isDev) return;
      console.warn(
        "[pcinbox] Socket pasarela no disponible en",
        pagosUrl,
        "— levanta server-pasarela-de-pagos si lo necesitas.",
      );
      socket.disconnect();
    };

    const joinUserRoom = () => {
      const token = getAuthToken();
      if (!token) return;

      try {
        const payload = jwtDecode<{ idUser?: number | string }>(token);
        if (payload?.idUser != null) {
          socket.emit("idUser", `user-${payload.idUser}`);
        }
      } catch {
        // token inválido
      }
    };

    const handleShipmentStatus = (data: {
      idShipment: number;
      idOrder: number;
      status: string;
    }) => {
      notifyShipmentStatusUpdate(data);
    };

    socket.on("connect", joinUserRoom);
    socket.on("connect_error", handleConnectError);
    socket.on("changeStatusShipment", handleShipmentStatus);
    if (socket.connected) {
      joinUserRoom();
    }

    setSocketPagosReady(true);

    return () => {
      socket.off("connect", joinUserRoom);
      socket.off("connect_error", handleConnectError);
      socket.off("changeStatusShipment", handleShipmentStatus);
      socket.disconnect();
      socketPagos.current = null;
      setSocketPagosReady(false);
    };
  }, [hasToken]);
  return (
    <CreateContext.Provider
      value={{
        dataModal,
        setDataModal,
        dataCart,
        setDataCart,
        priceCart,
        setPriceCart,
        hasToken,
        setHasToken,
        dataNotification,
        setDataNotification,
        rutaImgPerfil,
        setRutaImgPerfil,
        dataFavorites,
        setDataFavorites,
        selectedCard,
        setSelectedCard,
        handleSelectedCard,
        dataCard,
        setDataCard,
        buyNowProduct,
        setBuyNowProduct,
        dataProducts,
        setDataProducts,
        socketPagos,
        socketPagosReady,
        socketServer,
        socketCron,
        showProductsMenu,
        setShowProductsMenu,
        dataUserAddress,
        setDataUserAddress,
        isEditAddress,
        setIsEditAddress,
        dataAddress,
        setDataAddress,
        postalCodes,
        setPostalCodes,
        dataCategories,
        setDataCategories,
        addressByStore,
        setAddressByStore,
        totalFavorites,
        setTotalFavorites,
        httpLoadingCount,
        setHttpLoadingCount,
        cartSummary,
        setCartSummary,
        dicotechBranches,
        setDicotechBranches,
      }}
    >
      {children}
    </CreateContext.Provider>
  );
};

export const useTheContext = () => useContext(CreateContext);
