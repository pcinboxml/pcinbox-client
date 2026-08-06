"use client";

import { useTheContext } from "../services/globalContext";
import { useMediaQuery } from "@mui/material";
import useService from "../services/useService";
import { useEffect, useState } from "react";
import GridConfirmaProductos from "./gridConfirmaProductos";
import { pdf } from "@react-pdf/renderer";
import CotizacionPDF from "../components/UI/Cotizacion/Cotizacion";
import ProductI from "../interfaces/products/product.interface";
import useCheckoutSession from "../hooks/useCheckoutSession";
import useStorage from "../services/useStorage";
import useConfirmEmptyCart from "../hooks/useConfirmEmptyCart";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import useCartSync from "../hooks/useCartSync";
import { Eye, EyeOff } from "lucide-react";
import {
  clearCheckoutLocalStorage,
  isBuyNowCheckoutLine,
  normalizeStoreId,
  productIdsMatch,
  resolveCheckoutMode,
  resolveCheckoutProducts,
} from "../utils/checkoutStorage";
import { getCheckoutLineAvailabilityIssue } from "../utils/checkoutAvailability.utils";
import { Eye, EyeOff } from "lucide-react";

const AssemblyPasswordInput = ({ onConfirm }: { onConfirm: () => void }) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative mt-4">
      <input
        type={showPassword ? "text" : "password"}
        id="assembly-pwd-input"
        className="w-full rounded border border-gray-300 p-2 pr-11 text-black outline-none focus:border-blue-500"
        placeholder="Contraseña..."
        data-ignore-confirm="true"
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onConfirm();
          }
        }}
        autoFocus
      />
      <button
        type="button"
        onClick={() => setShowPassword((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center border-0 bg-transparent text-gray-500 hover:text-gray-700"
        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={showPassword}
      >
        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
};

const AssemblyPasswordInput = ({ onConfirm }: { onConfirm: () => void }) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative mt-4">
      <input
        type={showPassword ? "text" : "password"}
        id="assembly-pwd-input"
        className="w-full rounded border border-gray-300 p-2 pr-11 text-black outline-none focus:border-blue-500"
        placeholder="Contraseña..."
        data-ignore-confirm="true"
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onConfirm();
          }
        }}
        autoFocus
      />
      <button
        type="button"
        onClick={() => setShowPassword((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center border-0 bg-transparent text-gray-500 hover:text-gray-700"
        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={showPassword}
      >
        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
};

const useConfirmaProductos = () => {
  const { dataCart, setDataCart, setDataModal, buyNowProduct, hasToken } =
    useTheContext();
  const { requestPost, formatCurrency, onRouterLink } = useService();
  const { handleRemoveStorageDataCart, handleWriteStorageDataCart, checkoutMode } =
    useStorage();
  const { abandonBuyNow, updateBuyNowStore } = useCheckoutSession();
  const { refreshCartFromServer, clearCartEverywhere } = useCartSync();
  const { confirmEmptyCart } = useConfirmEmptyCart();
  const { clearDraft } = useCheckoutDraft();
  const isSmallScreen = useMediaQuery("(max-width: 1250px)", { noSsr: true });

  const [loadingClearCar, setLoadingClearCar] = useState(false);
  const [loadingRemoveProduct, setLoadingRemoveProduct] = useState(false);
  const [loadingCotizacion, setLoadingCotizacion] = useState(false);
  const [rowsConfirmProducts, setRowsConfirmProducts] = useState<any[]>([]);

  const activeMode = resolveCheckoutMode(checkoutMode, buyNowProduct, dataCart);
  const isBuyNowFlow = activeMode === "buy_now" && buyNowProduct != null;

  useEffect(() => {
    const sourceProducts = resolveCheckoutProducts(
      activeMode,
      buyNowProduct,
      dataCart,
    );

    if (sourceProducts.length === 0) {
      clearCheckoutLocalStorage({ clearProgress: false, clearBuyNow: false });
    }

    setRowsConfirmProducts(
      sourceProducts.map((itemCart) => {
        const issue = getCheckoutLineAvailabilityIssue(itemCart);

        return {
          id: itemCart.idProduct,
          idProductExt: itemCart.idProductExt,
          products: `${itemCart.name} ${itemCart.description}`,
          quantity: Number(itemCart.quantity),
          sucursal: itemCart.product_stock,
          storeId: itemCart?.storeId,
          totalConIva: Number(itemCart.price),
          total: Number(itemCart.price) * Number(itemCart.quantity),
          action: 1,
          isUnavailable: Boolean(issue),
          availabilityMessage: issue
            ? issue.kind === "inactive"
              ? "Producto no disponible"
              : issue.kind === "out_of_stock"
                ? "Sin stock en la sucursal seleccionada"
                : `Solo hay ${issue.available} disponible(s)`
            : null,
        };
      }),
    );
  }, [buyNowProduct, dataCart, activeMode]);

  const handleRemoveProduct = async (
    idProduct: string | number,
    storeId?: number | null,
  ) => {
    const isBuyNowLine = isBuyNowCheckoutLine(
      idProduct,
      activeMode,
      buyNowProduct,
    );

    if (isBuyNowLine) {
      setLoadingRemoveProduct(true);
      try {
        const { restoredCart } = abandonBuyNow();
        if (!restoredCart) {
          onRouterLink("/principal");
        }
      } finally {
        setLoadingRemoveProduct(false);
      }
      return;
    }

    const cartLine = (dataCart ?? []).find(
      (item) =>
        productIdsMatch(item.idProduct, idProduct) &&
        (storeId == null ||
          normalizeStoreId(item.storeId) === normalizeStoreId(storeId)),
    );
    const resolvedStoreId = normalizeStoreId(storeId ?? cartLine?.storeId);

    const matchesLine = (item: ProductI) =>
      productIdsMatch(item.idProduct, idProduct) &&
      normalizeStoreId(item.storeId) === resolvedStoreId;

    try {
      setLoadingRemoveProduct(true);

      if (!hasToken) {
        const remaining = (dataCart ?? []).filter((item) => !matchesLine(item));
        setDataCart(remaining);
        handleWriteStorageDataCart(remaining);

        if (remaining.length === 0) {
          onRouterLink("/principal");
        }
        return;
      }

      const resp = await requestPost(
        { idProduct, storeId: resolvedStoreId },
        "/cart/removeProduct",
      );

      if (resp?.status === 200) {
        const remaining = await refreshCartFromServer();

        if (remaining.length === 0) {
          onRouterLink("/principal");
        }
      }
    } catch {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message: "Error al eliminar el producto",
        showActions: true,
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
    } finally {
      setLoadingRemoveProduct(false);
    }
  };

  const handleShowModalVaciarCarrito = () => {
    if (isBuyNowFlow) {
      confirmEmptyCart({
        title: "Cancelar compra inmediata",
        message:
          "Se abandonará esta compra. Si tienes productos en tu carrito guardado, no se eliminarán.",
        onConfirmEmpty: async () => {
          try {
            setLoadingClearCar(true);
            const { restoredCart } = abandonBuyNow();
            if (!restoredCart) {
              onRouterLink("/principal");
            }
          } finally {
            setLoadingClearCar(false);
          }
        },
      });
      return;
    }

    confirmEmptyCart({
      onConfirmEmpty: async () => {
        try {
          setLoadingClearCar(true);
          await clearCartEverywhere();
          handleRemoveStorageDataCart();
          clearCheckoutLocalStorage({ clearProgress: true, clearBuyNow: true });
          await clearDraft();
          onRouterLink("/principal");
        } catch (error) {
          console.error(error);
        } finally {
          setLoadingClearCar(false);
        }
      },
    });
  };

  const handleGenerateCotizacion = async (
    products: ProductI[] | ProductI | null,
  ) => {
    if (products === null) {
      return;
    }

    const buildPdf = async (includeAssemblyService: boolean) => {
      try {
        setLoadingCotizacion(true);

        const name = typeof localStorage !== "undefined" ? localStorage.getItem("name") || "" : "";
        const lastname = typeof localStorage !== "undefined" ? localStorage.getItem("lastname") || "" : "";
        const fullName = `${name} ${lastname}`.trim() || undefined;

        let email = "";
        try {
          const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
          if (token) {
            const payloadBase64 = token.split(".")[1];
            const decodedPayload = atob(payloadBase64);
            const payload = JSON.parse(decodedPayload);
            email = payload.email || "";
          }
        } catch (e) {
          console.log("No se pudo decodificar el token");
        }
        
        if (!email) {
          email = typeof localStorage !== "undefined" ? localStorage.getItem("email") || "" : "";
        }

        const blob = await pdf(
          <CotizacionPDF
            noCotizacion={`#${new Date().getTime()}`}
            products={products}
            userName={fullName}
            userEmail={email || undefined}
            includeAssemblyService={includeAssemblyService}
          />,
        ).toBlob();

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `cotización-${new Date().getTime().toString()}.pdf`;
        link.click();
        URL.revokeObjectURL(url);

        setDataModal({
          isOpen: true,
          type: "success",
          message: "Descarga completada",
          title: "Cotización",
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      } catch (error) {
        console.log(error);
        setDataModal({
          isOpen: true,
          type: "error",
          message:
            "Ocurrió un error al intentar descargar el archivo, intenta de nuevo",
          title: "Error",
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      } finally {
        setLoadingCotizacion(false);
      }
    };

    try {
      let currentEmail = "";
      try {
        const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
        if (token) {
          const payloadBase64 = token.split(".")[1];
          const decodedPayload = atob(payloadBase64);
          const payload = JSON.parse(decodedPayload);
          currentEmail = payload.email || "";
        }
      } catch (e) {
        console.log("No se pudo decodificar el token para ensamble");
      }

      const authorizedEmail = process.env.NEXT_PUBLIC_ASSEMBLY_AUTHORIZED_EMAIL;
      const assemblyPassword = process.env.NEXT_PUBLIC_ASSEMBLY_PASSWORD;

      if (currentEmail && currentEmail === authorizedEmail) {
        const productsArr = Array.isArray(products) ? products : [products];
        const hasComponent = (keywords: string[]) => productsArr.some(p => {
          const textToSearch = `${p.name || ''} ${p.description || ''} ${JSON.stringify(p.caracteristicas || '')}`.toLowerCase();
          return keywords.some(k => textToSearch.includes(k));
        });

        const hasProcesador = hasComponent(["procesador", "cpu", "ryzen", "core i", "intel core"]);
        const hasMotherboard = hasComponent(["madre", "motherboard", "placa base", "tarjeta madre"]);
        const hasRAM = hasComponent(["ram", "memoria"]);
        const hasStorage = hasComponent(["ssd", "disco", "hdd", "estado solido", "nvme"]);
        const hasCase = hasComponent(["gabinete", "case", "chasis", "torre"]);
        const hasPSU = hasComponent(["fuente", "psu", "power supply"]);

        if (hasProcesador && hasMotherboard && hasRAM && hasStorage && hasCase && hasPSU) {
          const handleConfirm = () => {
            const input = document.getElementById("assembly-pwd-input") as HTMLInputElement;
            const pwd = input?.value || "";
            
            if (pwd === assemblyPassword) {
              setDataModal((prev) => ({ ...prev, isOpen: false }));
              buildPdf(true);
            } else {
              const continueWithoutAssembly = () => {
                setDataModal((prev) => ({ ...prev, isOpen: false }));
                buildPdf(false);
              };

              setDataModal({
                isOpen: true,
                title: "Contraseña incorrecta",
                type: "warning",
                message:
                  "La cotización se generará sin incluir el servicio de ensamble.",
                confirmLabel: "Continuar",
                cancelLabel: "",
                onConfirm: continueWithoutAssembly,
                onClose: continueWithoutAssembly,
              });
            }
          };

          setDataModal({
            isOpen: true,
            title: "Información",
            type: "info",
            message: "Ingresa la contraseña especial",
            showActions: true,
            children: <AssemblyPasswordInput onConfirm={handleConfirm} />,
            onConfirm: handleConfirm,
            onClose: () => {
              setDataModal((prev) => ({ ...prev, isOpen: false }));
              buildPdf(false);
            }
          });
          return;
        }
      }
      
      buildPdf(false);
    } catch (e) {
      buildPdf(false);
    }
  };

  const { columns } = GridConfirmaProductos({
    isSmallScreen,
    formatCurrency,
    loadingRemoveProduct,
    handleRemoveProduct,
    rowsConfirmProducts,
    setRowsConfirmProducts,
    isBuyNowFlow,
    updateBuyNowStore,
    refreshCartFromServer,
    requestPost,
  });

  return {
    rowsConfirmProducts,
    columns,
    loadingClearCar,
    loadingCotizacion,
    isBuyNowFlow,
    handleShowModalVaciarCarrito,
    handleGenerateCotizacion,
  };
};

export default useConfirmaProductos;
