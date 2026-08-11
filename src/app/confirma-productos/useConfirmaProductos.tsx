"use client";

import { useTheContext, type ModalData } from "../services/globalContext";
import { useMediaQuery } from "@mui/material";
import useService from "../services/useService";
import { useEffect, useRef, useState } from "react";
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
import useQuotePersistence, {
  PersistedQuoteFile,
} from "../hooks/useQuotePersistence";
import { getAuthToken } from "../utils/authStorage";
import { isJwtExpired } from "../utils/jwt.utils";

type QuoteUiPhase = "idle" | "assembly" | "generating" | "result";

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

const waitForNextPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });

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
  const [isGeneratingQuote, setIsGeneratingQuote] = useState(false);
  const [isAwaitingAssemblyPassword, setIsAwaitingAssemblyPassword] =
    useState(false);
  const [rowsConfirmProducts, setRowsConfirmProducts] = useState<any[]>([]);

  const generatingQuoteRef = useRef(false);
  const quotePhaseRef = useRef<QuoteUiPhase>("idle");
  const quoteFlowIdRef = useRef(0);

  const { isSaving, saveQuote, clearPendingQuote } = useQuotePersistence();

  const isQuoteBusy = () =>
    quotePhaseRef.current !== "idle" ||
    generatingQuoteRef.current ||
    isSaving;

  const beginQuoteFlow = () => {
    quoteFlowIdRef.current += 1;
    return quoteFlowIdRef.current;
  };

  const isActiveQuoteFlow = (flowId: number) =>
    quoteFlowIdRef.current === flowId;

  const setQuotePhase = (phase: QuoteUiPhase) => {
    quotePhaseRef.current = phase;
    setIsAwaitingAssemblyPassword(phase === "assembly");
  };

  /** Evita narrowing incorrecto de `quotePhaseRef` tras awaits. */
  const isQuotePhase = (phase: QuoteUiPhase) =>
    quotePhaseRef.current === phase;

  const closeOwnedModal = () => {
    setDataModal({
      isOpen: false,
      type: "info",
      title: "",
      message: "",
      children: undefined,
      showActions: true,
      confirmLoading: false,
      confirmLabel: "Aceptar",
      cancelLabel: "Cancelar",
      onClose: () => {},
      onConfirm: () => {},
    });
  };

  /** Abre un modal del flujo de cotización solo en fases permitidas. */
  const openQuoteModal = (
    phase: QuoteUiPhase,
    data: Omit<ModalData, "isOpen" | "onClose" | "onConfirm"> & {
      onClose?: () => void;
      onConfirm?: () => void | Promise<void>;
    },
  ) => {
    // Nunca pisar el modal de contraseña / aviso de ensamble con cupo/éxito/error.
    if (isQuotePhase("assembly") && phase !== "assembly") {
      return;
    }

    const { onClose: userOnClose, onConfirm: userOnConfirm, ...rest } = data;
    setQuotePhase(phase);

    setDataModal({
      showActions: true,
      children: undefined,
      confirmLoading: false,
      confirmLabel: "Aceptar",
      cancelLabel: "Cancelar",
      ...rest,
      isOpen: true,
      onClose: () => {
        // Si el caller define onClose, él controla la transición (p. ej. → generar PDF).
        if (userOnClose) {
          userOnClose();
          return;
        }
        setQuotePhase("idle");
        closeOwnedModal();
      },
      onConfirm: async () => {
        if (userOnConfirm) {
          await userOnConfirm();
          return;
        }
        setQuotePhase("idle");
        closeOwnedModal();
      },
    });
  };

  const cancelQuoteFlow = () => {
    quoteFlowIdRef.current += 1;
    generatingQuoteRef.current = false;
    setIsGeneratingQuote(false);
    clearPendingQuote();
    setQuotePhase("idle");
    closeOwnedModal();
  };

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
    if (isQuotePhase("assembly")) {
      // Evita que otro modal tape la contraseña especial.
      return;
    }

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
      if (isQuotePhase("assembly")) return;
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message: "Error al eliminar el producto",
        showActions: true,
        children: undefined,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } finally {
      setLoadingRemoveProduct(false);
    }
  };

  const handleShowModalVaciarCarrito = () => {
    if (isQuotePhase("assembly")) {
      // Cancela el flujo de cotización; no mezclar con vaciar carrito.
      cancelQuoteFlow();
    }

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

  const downloadQuote = (quote: PersistedQuoteFile) => {
    const url = URL.createObjectURL(quote.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cotización-${quote.quoteNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const dismissQuoteResult = () => {
    setQuotePhase("idle");
    closeOwnedModal();
  };

  const showQuoteSaveFailure = (quote: PersistedQuoteFile, flowId: number) => {
    if (!isActiveQuoteFlow(flowId)) return;

    openQuoteModal("result", {
      type: "error",
      title: "No se pudo guardar la cotización",
      message:
        "La cotización no se descargó. Puedes reintentar guardarla sin generar un PDF nuevo.",
      confirmLabel: "Reintentar",
      cancelLabel: "Cerrar",
      onConfirm: async () => {
        if (!isActiveQuoteFlow(flowId)) return;
        setDataModal((prev) => ({ ...prev, confirmLoading: true }));
        await persistAndDownloadQuote(quote, flowId);
      },
      onClose: dismissQuoteResult,
    });
  };

  const showQuoteLimit = (flowId: number, resetAt?: string) => {
    if (!isActiveQuoteFlow(flowId)) return;

    clearPendingQuote();
    const resetDate = resetAt ? new Date(resetAt) : null;
    const resetLabel =
      resetDate && !Number.isNaN(resetDate.getTime())
        ? resetDate.toLocaleString("es-MX", {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : "dentro de las próximas 24 horas";

    openQuoteModal("result", {
      type: "warning",
      title: "Límite de cotizaciones alcanzado",
      message: `Ya generaste 3 cotizaciones para esta misma configuración. Podrás volver a generarla ${resetLabel}. También puedes modificar productos, cantidades o sucursal.`,
      confirmLabel: "Entendido",
      cancelLabel: "",
      onConfirm: dismissQuoteResult,
      onClose: dismissQuoteResult,
    });
  };

  const persistAndDownloadQuote = async (
    quote: PersistedQuoteFile,
    flowId: number,
  ) => {
    if (!isActiveQuoteFlow(flowId)) return;
    // Resultado solo después de salir de assembly.
    if (isQuotePhase("assembly")) return;

    try {
      const saved = await saveQuote(quote);
      if (!saved || !isActiveQuoteFlow(flowId)) return;

      downloadQuote(quote);
      const remaining = saved.quota?.remaining;

      openQuoteModal("result", {
        type: "success",
        title: "Cotización",
        message:
          typeof remaining === "number"
            ? `Descarga completada. Puedes generar ${remaining} cotización${
                remaining === 1 ? "" : "es"
              } más con esta misma configuración durante las próximas 24 horas.`
            : "Descarga completada",
        confirmLabel: "Aceptar",
        cancelLabel: "",
        onConfirm: dismissQuoteResult,
        onClose: dismissQuoteResult,
      });
    } catch (error) {
      if (!isActiveQuoteFlow(flowId)) return;

      const quoteError = error as {
        response?: {
          status?: number;
          data?: { quota?: { resetAt?: string } };
        };
      };
      if (quoteError.response?.status === 429) {
        showQuoteLimit(flowId, quoteError.response.data?.quota?.resetAt);
        return;
      }
      console.error("No se pudo guardar la cotización", error);
      showQuoteSaveFailure(quote, flowId);
    }
  };

  const buildPdf = async (
    products: ProductI[] | ProductI,
    includeAssemblyService: boolean,
    flowId: number,
  ) => {
    if (!isActiveQuoteFlow(flowId) || generatingQuoteRef.current) return;

    setQuotePhase("generating");
    generatingQuoteRef.current = true;
    setIsGeneratingQuote(true);

    try {
      const name =
        typeof localStorage !== "undefined"
          ? localStorage.getItem("name") || ""
          : "";
      const lastname =
        typeof localStorage !== "undefined"
          ? localStorage.getItem("lastname") || ""
          : "";
      const fullName = `${name} ${lastname}`.trim() || undefined;

      let email = "";
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        if (token) {
          const payloadBase64 = token.split(".")[1];
          const decodedPayload = atob(payloadBase64);
          const payload = JSON.parse(decodedPayload);
          email = payload.email || "";
        }
      } catch {
        console.log("No se pudo decodificar el token");
      }

      if (!email) {
        email =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("email") || ""
            : "";
      }

      const quoteNumber = String(new Date().getTime());
      const productsArray = Array.isArray(products) ? products : [products];
      const totalAmount = productsArray.reduce(
        (total, product) =>
          total + Number(product.price ?? 0) * Number(product.quantity ?? 1),
        0,
      );
      const itemCount = productsArray.reduce(
        (total, product) => total + Number(product.quantity ?? 1),
        0,
      );

      const blob = await pdf(
        <CotizacionPDF
          noCotizacion={`#${quoteNumber}`}
          products={products}
          userName={fullName}
          userEmail={email || undefined}
          includeAssemblyService={includeAssemblyService}
        />,
      ).toBlob();

      if (!isActiveQuoteFlow(flowId)) return;

      await persistAndDownloadQuote(
        {
          blob,
          quoteNumber,
          totalAmount: Math.round((totalAmount + Number.EPSILON) * 100) / 100,
          itemCount,
          includeAssemblyService,
          checkoutContext: {
            mode: activeMode,
            lines: productsArray.map((product) => ({
              productId: String(product.idProduct),
              quantity: Number(product.quantity ?? 1),
              storeId: normalizeStoreId(product.storeId),
            })),
          },
        },
        flowId,
      );
    } catch (error) {
      console.error("No se pudo generar la cotización", error);
      if (!isActiveQuoteFlow(flowId)) return;

      openQuoteModal("result", {
        type: "error",
        title: "Error",
        message:
          "Ocurrió un error al intentar generar el archivo, intenta de nuevo",
        confirmLabel: "Aceptar",
        cancelLabel: "",
        onConfirm: dismissQuoteResult,
        onClose: dismissQuoteResult,
      });
    } finally {
      generatingQuoteRef.current = false;
      setIsGeneratingQuote(false);
    }
  };

  /** Cierra el modal actual y recién después genera el PDF (sin solapar UI). */
  const proceedWithQuote = async (
    products: ProductI[] | ProductI,
    includeAssemblyService: boolean,
    flowId: number,
  ) => {
    if (!isActiveQuoteFlow(flowId)) return;
    // Evita doble disparo (Aceptar + onClose, o doble click).
    if (isQuotePhase("generating") || generatingQuoteRef.current) {
      return;
    }

    setQuotePhase("generating");
    closeOwnedModal();
    await waitForNextPaint();

    if (!isActiveQuoteFlow(flowId)) return;
    await buildPdf(products, includeAssemblyService, flowId);
  };

  const needsAssemblyPassword = (products: ProductI[] | ProductI) => {
    let currentEmail = "";
    try {
      const token =
        typeof localStorage !== "undefined"
          ? localStorage.getItem("token")
          : null;
      if (token) {
        const payloadBase64 = token.split(".")[1];
        const decodedPayload = atob(payloadBase64);
        const payload = JSON.parse(decodedPayload);
        currentEmail = payload.email || "";
      }
    } catch {
      console.log("No se pudo decodificar el token para ensamble");
    }

    const authorizedEmail = process.env.NEXT_PUBLIC_ASSEMBLY_AUTHORIZED_EMAIL;
    const assemblyPassword = process.env.NEXT_PUBLIC_ASSEMBLY_PASSWORD;
    if (!currentEmail || currentEmail !== authorizedEmail || !assemblyPassword) {
      return null;
    }

    const productsArr = Array.isArray(products) ? products : [products];
    const hasComponent = (keywords: string[]) =>
      productsArr.some((p) => {
        const textToSearch =
          `${p.name || ""} ${p.description || ""} ${JSON.stringify(p.caracteristicas || "")}`.toLowerCase();
        return keywords.some((k) => textToSearch.includes(k));
      });

    const completeBuild =
      hasComponent(["procesador", "cpu", "ryzen", "core i", "intel core"]) &&
      hasComponent(["madre", "motherboard", "placa base", "tarjeta madre"]) &&
      hasComponent(["ram", "memoria"]) &&
      hasComponent(["ssd", "disco", "hdd", "estado solido", "nvme"]) &&
      hasComponent(["gabinete", "case", "chasis", "torre"]) &&
      hasComponent(["fuente", "psu", "power supply"]);

    if (!completeBuild) return null;
    return assemblyPassword;
  };

  const openAssemblyPasswordModal = (
    products: ProductI[] | ProductI,
    assemblyPassword: string,
    flowId: number,
  ) => {
    const handleConfirm = () => {
      if (!isActiveQuoteFlow(flowId) || !isQuotePhase("assembly")) {
        return;
      }

      const input = document.getElementById(
        "assembly-pwd-input",
      ) as HTMLInputElement | null;
      const pwd = input?.value || "";

      if (pwd === assemblyPassword) {
        void proceedWithQuote(products, true, flowId);
        return;
      }

      // Contraseña incorrecta: modal intermedio, aún en fase assembly
      // (bloquea cupo/éxito hasta que el usuario continúe).
      openQuoteModal("assembly", {
        type: "warning",
        title: "Contraseña incorrecta",
        message:
          "La cotización se generará sin incluir el servicio de ensamble.",
        confirmLabel: "Continuar",
        cancelLabel: "",
        children: undefined,
        onConfirm: () => {
          void proceedWithQuote(products, false, flowId);
        },
        onClose: () => {
          void proceedWithQuote(products, false, flowId);
        },
      });
    };

    openQuoteModal("assembly", {
      type: "info",
      title: "Información",
      message: "Ingresa la contraseña especial",
      showActions: true,
      confirmLabel: "Aceptar",
      cancelLabel: "Cancelar",
      children: <AssemblyPasswordInput onConfirm={handleConfirm} />,
      onConfirm: handleConfirm,
      onClose: () => {
        // Cancelar / X / fuera = sin ensamble, pero sin solapar con otro modal.
        void proceedWithQuote(products, false, flowId);
      },
    });
  };

  const handleGenerateCotizacion = async (
    products: ProductI[] | ProductI | null,
  ) => {
    if (products === null || isQuoteBusy()) {
      return;
    }

    const authToken = getAuthToken();
    if (!authToken || isJwtExpired(authToken)) {
      openQuoteModal("result", {
        type: "info",
        title: "Sesión requerida",
        message: "Inicia sesión para generar y guardar una cotización.",
        showActions: true,
        confirmLabel: "Aceptar",
        cancelLabel: "",
        onConfirm: dismissQuoteResult,
        onClose: dismissQuoteResult,
      });
      return;
    }

    const flowId = beginQuoteFlow();

    try {
      const assemblyPassword = needsAssemblyPassword(products);
      if (assemblyPassword) {
        openAssemblyPasswordModal(products, assemblyPassword, flowId);
        return;
      }

      setQuotePhase("generating");
      await buildPdf(products, false, flowId);
    } catch {
      if (!isActiveQuoteFlow(flowId)) return;
      await buildPdf(products, false, flowId);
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
    loadingCotizacion:
      isGeneratingQuote || isSaving || isAwaitingAssemblyPassword,
    isBuyNowFlow,
    handleShowModalVaciarCarrito,
    handleGenerateCotizacion,
  };
};

export default useConfirmaProductos;
