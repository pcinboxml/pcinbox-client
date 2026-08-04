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
import {
  clearCheckoutLocalStorage,
  isBuyNowCheckoutLine,
  normalizeStoreId,
  productIdsMatch,
  resolveCheckoutMode,
  resolveCheckoutProducts,
} from "../utils/checkoutStorage";
import { getCheckoutLineAvailabilityIssue } from "../utils/checkoutAvailability.utils";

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

    let includeAssemblyService = false;

    try {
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

      const authorizedEmail = process.env.NEXT_PUBLIC_ASSEMBLY_AUTHORIZED_EMAIL;
      const assemblyPassword = process.env.NEXT_PUBLIC_ASSEMBLY_PASSWORD;

      if (email === authorizedEmail) {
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
          const pwd = window.prompt("Componentes de ensamble detectados.\n\nIngresa la contraseña especial para incluir el texto 'Servicio de ensamble incluido' en el PDF:\n(Si la dejas en blanco o cancelas, se generará la cotización normal)");
          if (pwd !== null && pwd !== "") {
            if (pwd === assemblyPassword) {
              includeAssemblyService = true;
            } else {
              alert("Contraseña incorrecta. Se generará la cotización normal.");
            }
          }
        }
      }

      setLoadingCotizacion(true);

      const name = typeof localStorage !== "undefined" ? localStorage.getItem("name") || "" : "";
      const lastname = typeof localStorage !== "undefined" ? localStorage.getItem("lastname") || "" : "";
      const fullName = `${name} ${lastname}`.trim() || undefined;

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
