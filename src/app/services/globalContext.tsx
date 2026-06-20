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
} from "react";
import ProductI from "../interfaces/products/product.interface";
import { FavoritesI } from "../interfaces/favorites/favorites.interface";
import { CardI } from "../interfaces/card/card.interface";
import type { Socket } from "socket.io-client";
import io from "socket.io-client";
import { AddressI } from "../interfaces/address/address.interface";
import { DataSendI } from "../interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "../interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import useService from "./useService";
import useProveedores from "./proveedores/useProveedores";
import { ProviderBranchI } from "../interfaces/branches/branch.interface";
import { usePathname } from "next/navigation";
import { CartSummary, EMPTY_CART_SUMMARY } from "../utils/cartSummary";

type ModalType = "success" | "error" | "warning" | "info";

type NotificationType = "success" | "error" | "warning" | "info";

type SocketType = ReturnType<typeof io>;

interface ModalData {
  isOpen: boolean;
  onClose: () => void;
  type: ModalType;
  title: string;
  message: string | React.ReactNode;
  onConfirm: () => void;
  children?: any;
  showActions?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
}

export type { ModalData };

interface NotificationData {
  open: boolean;
  handleClose: () => void;
  type: NotificationType;
  message: string;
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
  cartSummary: CartSummary;
  setCartSummary: Dispatch<SetStateAction<CartSummary>>;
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
  /** Contador de peticiones HTTP en vuelo. > 0 === cargando */
  httpLoadingCount: number;
  setHttpLoadingCount: Dispatch<SetStateAction<number>>;
  dicotechBranches: ProviderBranchI[];
}

const CreateContext = createContext<ContextProps>({
  dataModal: {
    isOpen: false,
    onClose: () => {},
    type: "success",
    title: "",
    message: "",
    onConfirm: () => {},
    children: "",
    showActions: true,
  },
  setDataModal: () => {},
  dataCart: [],
  setDataCart: () => {},
  buyNowProduct: null,
  setBuyNowProduct: () => {},
  priceCart: 0,
  setPriceCart: () => {},
  cartSummary: EMPTY_CART_SUMMARY,
  setCartSummary: () => {},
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
  dicotechBranches: [],
  // setIdAddressEnvio: () => {},
});

export const GlobalProvider = ({ children }: { children: any }) => {
  const pathName = usePathname();

  //Data para los modales
  const [dataModal, setDataModal] = useState<ModalData>({
    isOpen: false,
    onClose: () => {},
    type: "success",
    title: "",
    message: "",
    onConfirm: () => {},
    children: "",
    showActions: true,
  });

  const { requestGet } = useService();
  const { requestGetProveedor } = useProveedores();

  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [dataCart, setDataCart] = useState<ProductI[]>([]);
  const [buyNowProduct, setBuyNowProduct] = useState<ProductI | null>(null);
  const [dataFavorites, setDataFavorites] = useState<FavoritesI[]>([]);
  const [priceCart, setPriceCart] = useState<number>(0);
  const [cartSummary, setCartSummary] = useState<CartSummary>(EMPTY_CART_SUMMARY);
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

  const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
  const [totalFavorites, setTotalFavorites] = useState<number>(0);
  const [httpLoadingCount, setHttpLoadingCount] = useState<number>(0);
  const [dicotechBranches, setDicotechBranches] = useState<ProviderBranchI[]>(
    [],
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

    const handleGetDataFavorites = async () => {
      try {
        const resp = await requestGet("/favorites/getFavoritesUser");
        if (resp.status === 200) {
          setDataFavorites(resp.data.data.data);
        }
      } catch {
        setDataFavorites([]);
      }
    };

    // if (
    //   pathName === "/" ||
    //   pathName === "/principal" ||
    //   pathName.startsWith("/detailsProduct/")
    // ) {
    //   getListProducts();
    // }

    if (pathName === "/favorites") {
      handleGetDataFavorites();
    }

    return () => {
      controller.abort();
    };
  }, [pathName]);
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

    const loadDicotechBranches = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL_PROVEEDOR}/getBranchesByProvider/3`,
        );
        const json = await res.json();
        if (json?.data) {
          setDicotechBranches(json.data);
        }
      } catch {
        setDicotechBranches([]);
      }
    };

    loadDicotechBranches();
  }, []);

  useEffect(() => {
    socketServer.current = io(process.env.NEXT_PUBLIC_SOCKET_PROVEEDOR || "", {
      reconnection: true,
      reconnectionAttempts: Infinity, // intenta siempre
      reconnectionDelay: 1000, // empieza con 1s
      reconnectionDelayMax: 5000, // máximo 5s
      timeout: 20000,
    });
    socketPagos.current = io(process.env.NEXT_PUBLIC_SOCKET_PAGOS || "", {
      reconnection: true,
      reconnectionAttempts: Infinity, // intenta siempre
      reconnectionDelay: 1000, // empieza con 1s
      reconnectionDelayMax: 5000, // máximo 5s
      timeout: 20000,
    });

    // socketCron.current = io(process.env.NEXT_PUBLIC_SOCKET_CRON || "", {
    //   reconnection: true,
    //   reconnectionAttempts: Infinity, // intenta siempre
    //   reconnectionDelay: 1000, // empieza con 1s
    //   reconnectionDelayMax: 5000, // máximo 5s
    //   timeout: 20000,
    // });

    return () => {
      socketServer.current?.disconnect();
      socketPagos.current?.disconnect();
      // socketCron?.current?.disconnect();
    };
  }, []);
  return (
    <CreateContext.Provider
      value={{
        dataModal,
        setDataModal,
        dataCart,
        setDataCart,
        priceCart,
        setPriceCart,
        cartSummary,
        setCartSummary,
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
        dicotechBranches,
      }}
    >
      {children}
    </CreateContext.Provider>
  );
};

export const useTheContext = () => useContext(CreateContext);
