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
import {
  checkoutLineUiKey,
  clearCheckoutLocalStorage,
  isBuyNowCheckoutLine,
  normalizeStoreId,
  productIdsMatch,
  resolveCheckoutMode,
  resolveCheckoutProducts,
} from "../utils/checkoutStorage";
import { getCheckoutLineAvailabilityIssue } from "../utils/checkoutAvailability.utils";
import { resolveProductBranchDisplayStock } from "../utils/cartLineHelpers";
import useQuotePersistence, {
  PersistedQuoteFile,
} from "../hooks/useQuotePersistence";
import { getAuthToken } from "../utils/authStorage";
import { isJwtExpired } from "../utils/jwt.utils";
import { needsAssemblyPassword } from "../utils/assemblyQuote";
import AssemblyPasswordInput from "../components/checkout/AssemblyPasswordInput";
import {
  shareQuotePdfViaWhatsApp,
  validateQuoteContactPhone,
} from "../utils/quoteWhatsApp";

type QuoteUiPhase = "idle" | "contact" | "generating" | "result";

type QuoteContactOverrides = {
  name: string;
  phone: string;
};

const LADA_OPTIONS = ["+52", "+1", "+34", "+54", "+57", "+56", "+51", "+58"];

/** Nombre y teléfono opcionales (lada como /register). */
const QuoteContactFields = ({ onConfirm }: { onConfirm: () => void }) => {
  const [name, setName] = useState("");
  const [lada, setLada] = useState("+52");
  const [phone, setPhone] = useState("");

  return (
    <div className="mt-3 flex w-full flex-col gap-3 text-left">
      <p className="m-0 text-sm text-gray-500">
        Opcional. Si capturas teléfono (10 dígitos), al terminar se abrirá
        WhatsApp con ese número para enviar la cotización. Si dejas vacío, se
        usarán los datos de tu cuenta en el PDF.
      </p>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        Nombre
        <input
          id="quote-contact-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-ignore-confirm="true"
          placeholder="Nombre para la cotización"
          className="w-full rounded border border-gray-300 p-2 text-black outline-none focus:border-blue-500"
          autoFocus
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-700">
        Teléfono
        <div className="flex items-stretch">
          <select
            id="quote-contact-lada"
            value={lada}
            onChange={(event) => setLada(event.target.value)}
            data-ignore-confirm="true"
            className="w-[90px] shrink-0 rounded-l border border-r-0 border-gray-300 bg-gray-50 p-2 text-black outline-none"
          >
            {LADA_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <input
            id="quote-contact-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            data-ignore-confirm="true"
            placeholder="Teléfono (10 dígitos)"
            className="w-full rounded-r border border-gray-300 p-2 text-black outline-none focus:border-blue-500"
            onChange={(event) => {
              const val = event.target.value;
              if (/^\d*$/.test(val) && val.length <= 10) {
                setPhone(val);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onConfirm();
              }
            }}
          />
        </div>
      </label>
    </div>
  );
};

const readQuoteContactOverrides = (): QuoteContactOverrides => {
  const nameInput = document.getElementById(
    "quote-contact-name",
  ) as HTMLInputElement | null;
  const ladaInput = document.getElementById(
    "quote-contact-lada",
  ) as HTMLSelectElement | null;
  const phoneInput = document.getElementById(
    "quote-contact-phone",
  ) as HTMLInputElement | null;

  const name = nameInput?.value?.trim() || "";
  const lada = ladaInput?.value?.trim() || "+52";
  const phoneDigits = phoneInput?.value?.trim() || "";
  const phone = phoneDigits ? `${lada} ${phoneDigits}` : "";

  return { name, phone };
};

const resolvePdfClientIdentity = async (overrides: QuoteContactOverrides) => {
  const accountName =
    typeof localStorage !== "undefined"
      ? `${localStorage.getItem("name") || ""} ${localStorage.getItem("lastname") || ""}`.trim()
      : "";

  let accountEmail = "";
  try {
    const token =
      typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      const payloadBase64 = token.split(".")[1];
      const decodedPayload = atob(payloadBase64);
      const payload = JSON.parse(decodedPayload);
      accountEmail = payload.email || "";
    }
  } catch {
    // ignore
  }
  if (!accountEmail && typeof localStorage !== "undefined") {
    accountEmail = localStorage.getItem("email") || "";
  }

  const hasName = Boolean(overrides.name);
  const hasPhone = Boolean(overrides.phone);

  if (!hasName && !hasPhone) {
    const { fetchAccountPhoneForQuote } = await import(
      "@/app/utils/quoteAccountPhone"
    );
    const accountPhone = await fetchAccountPhoneForQuote();
    return {
      userName: accountName || undefined,
      userEmail: accountEmail || undefined,
      userPhone: accountPhone || undefined,
    };
  }

  if (hasName && !hasPhone) {
    return {
      userName: overrides.name,
      userEmail: undefined,
      userPhone: undefined,
    };
  }

  if (!hasName && hasPhone) {
    return {
      userName: undefined,
      userEmail: undefined,
      userPhone: overrides.phone,
    };
  }

  // Ambos opcionales ingresados: solo esos dos (sin correo de cuenta).
  return {
    userName: overrides.name,
    userEmail: undefined,
    userPhone: overrides.phone,
  };
};

const waitForNextPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });

const useConfirmaProductos = () => {
  const { dataCart, setDataCart, setDataModal, buyNowProduct, hasToken, dataCategories } =
    useTheContext();
  const { requestPost, formatCurrency, onRouterLink } = useService();
  const { handleRemoveStorageDataCart, handleWriteStorageDataCart, checkoutMode } =
    useStorage();
  const { abandonBuyNow, updateBuyNowStore } = useCheckoutSession();
  const { refreshCartFromServer, clearCartEverywhere, changeCartLineQuantity, changeCartBranch, removeCartLine } = useCartSync();
  const { confirmEmptyCart } = useConfirmEmptyCart();
  const { clearDraft } = useCheckoutDraft();
  const isSmallScreen = useMediaQuery("(max-width: 1250px)", { noSsr: true });
  const isMobileCheckout = useMediaQuery("(max-width: 767px)", { noSsr: true });

  const [loadingClearCar, setLoadingClearCar] = useState(false);
  const [loadingRemoveProduct, setLoadingRemoveProduct] = useState(false);
  const [removingProductKey, setRemovingProductKey] = useState<string | null>(
    null,
  );
  const [changingSucursal, setChangingSucursal] = useState(false);
  const [isGeneratingQuote, setIsGeneratingQuote] = useState(false);
  const [isAwaitingAssemblyPassword, setIsAwaitingAssemblyPassword] =
    useState(false);
  const [assemblyPasswordError, setAssemblyPasswordError] = useState<
    string | null
  >(null);
  const [rowsConfirmProducts, setRowsConfirmProducts] = useState<any[]>([]);

  const generatingQuoteRef = useRef(false);
  const removingProductRef = useRef(false);
  const changingSucursalRef = useRef(false);
  const quotePhaseRef = useRef<QuoteUiPhase>("idle");
  const quoteFlowIdRef = useRef(0);
  /** Teléfono E.164 capturado en el modal (solo dígitos) para abrir WhatsApp. */
  const pendingWhatsAppE164Ref = useRef<string | null>(null);

  const { isSaving, saveQuote, clearPendingQuote } = useQuotePersistence();

  const beginChangingSucursal = () => {
    if (changingSucursalRef.current) return false;
    changingSucursalRef.current = true;
    setChangingSucursal(true);
    return true;
  };

  const endChangingSucursal = () => {
    changingSucursalRef.current = false;
    setChangingSucursal(false);
  };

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
    // Bloquea el botón de cotizar mientras hay modal de contacto.
    setIsAwaitingAssemblyPassword(phase === "contact");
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
    // Nunca pisar contacto con cupo/éxito/error.
    if (isQuotePhase("contact") && phase !== "contact") {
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
    pendingWhatsAppE164Ref.current = null;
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
          id: `${itemCart.idProduct}:${itemCart.storeId ?? "null"}`,
          idProduct: itemCart.idProduct,
          idProductExt: itemCart.idProductExt,
          products: `${itemCart.name} ${itemCart.description}`,
          quantity: Number(itemCart.quantity),
          sucursal: itemCart.product_stock,
          storeId: itemCart?.storeId,
          providerId: itemCart.providerId,
          stock: resolveProductBranchDisplayStock(itemCart),
          totalConIva: Number(itemCart.price),
          total: Number(itemCart.price) * Number(itemCart.quantity),
          action: 1,
          isUnavailable: Boolean(issue),
          availabilityMessage: issue
            ? issue.kind === "inactive"
              ? "Producto no disponible"
              : issue.kind === "out_of_stock"
                ? "Sin stock en la bodega seleccionada"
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
    if (removingProductRef.current || loadingRemoveProduct) return;

    removingProductRef.current = true;
    setRemovingProductKey(checkoutLineUiKey(idProduct, storeId));
    setLoadingRemoveProduct(true);

    const isBuyNowLine = isBuyNowCheckoutLine(
      idProduct,
      activeMode,
      buyNowProduct,
    );

    const clearRemoveLoading = () => {
      removingProductRef.current = false;
      setRemovingProductKey(null);
      setLoadingRemoveProduct(false);
    };

    if (isBuyNowLine) {
      try {
        const { restoredCart } = abandonBuyNow();
        if (!restoredCart) {
          onRouterLink("/principal");
        }
      } finally {
        clearRemoveLoading();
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

    try {
      const remaining = await removeCartLine(
        {
          idProduct,
          storeId: resolvedStoreId ?? undefined,
        },
        { fullRefresh: true, suppressErrorModal: true },
      );

      if (remaining.length === 0) {
        onRouterLink("/principal");
      }
    } catch (error: any) {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message:
          error?.message ||
          "Error al eliminar el producto. Revisa tu conexión e inténtalo de nuevo.",
        showActions: true,
        children: undefined,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } finally {
      clearRemoveLoading();
    }
  };

  const handleShowModalVaciarCarrito = () => {
    if (isQuotePhase("contact")) {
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
      message: `Ya generaste 3 cotizaciones para esta misma configuración. Podrás volver a generarla ${resetLabel}. También puedes modificar productos, cantidades o bodega.`,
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

    try {
      const saved = await saveQuote(quote);
      if (!saved || !isActiveQuoteFlow(flowId)) return;

      downloadQuote(quote);
      const remaining = saved.quota?.remaining;

      const whatsAppE164 = pendingWhatsAppE164Ref.current;
      pendingWhatsAppE164Ref.current = null;
      let whatsAppHint = "";
      if (whatsAppE164) {
        const shareResult = await shareQuotePdfViaWhatsApp({
          blob: quote.blob,
          quoteNumber: quote.quoteNumber,
          e164Digits: whatsAppE164,
        });
        whatsAppHint = shareResult.message;
      }

      const quotaMessage =
        typeof remaining === "number"
          ? `Descarga completada. Puedes generar ${remaining} cotización${
              remaining === 1 ? "" : "es"
            } más con esta misma configuración durante las próximas 24 horas.`
          : "Descarga completada";

      openQuoteModal("result", {
        type: "success",
        title: "Cotización",
        message: `${quotaMessage}${whatsAppHint}`,
        confirmLabel: "Aceptar",
        cancelLabel: "",
        onConfirm: dismissQuoteResult,
        onClose: dismissQuoteResult,
      });
    } catch (error) {
      pendingWhatsAppE164Ref.current = null;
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
    contactOverrides: QuoteContactOverrides = { name: "", phone: "" },
  ) => {
    if (!isActiveQuoteFlow(flowId) || generatingQuoteRef.current) return;

    setQuotePhase("generating");
    generatingQuoteRef.current = true;
    setIsGeneratingQuote(true);

    try {
      const { userName, userEmail, userPhone } =
        await resolvePdfClientIdentity(contactOverrides);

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
          userName={userName}
          userEmail={userEmail}
          userPhone={userPhone}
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
              unitPrice: Number(product.price) || 0,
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

  const readInlineAssemblyPassword = () => {
    const input = document.getElementById(
      "assembly-pwd-input",
    ) as HTMLInputElement | null;
    return input?.value?.trim() || "";
  };

  const clearInlineAssemblyPassword = () => {
    const input = document.getElementById(
      "assembly-pwd-input",
    ) as HTMLInputElement | null;
    if (input) input.value = "";
  };

  const resolveAssemblyInclude = (assemblyPassword: string) => {
    const pwd = readInlineAssemblyPassword();
    if (pwd === assemblyPassword) {
      setAssemblyPasswordError(null);
      return true;
    }
    if (pwd) {
      setAssemblyPasswordError(
        "Contraseña incorrecta. La cotización se generará sin ensamble.",
      );
    } else {
      setAssemblyPasswordError(null);
    }
    return false;
  };

  const continueQuoteAfterContact = async (
    products: ProductI[] | ProductI,
    contactOverrides: QuoteContactOverrides,
    flowId: number,
  ) => {
    if (!isActiveQuoteFlow(flowId)) return;

    const assemblyPassword = needsAssemblyPassword(products, dataCategories);
    if (assemblyPassword) {
      const includeAssembly = resolveAssemblyInclude(assemblyPassword);
      // Una sola vez por generación: no reutilizar en cotizaciones siguientes.
      clearInlineAssemblyPassword();
      await buildPdf(products, includeAssembly, flowId, contactOverrides);
      return;
    }

    await buildPdf(products, false, flowId, contactOverrides);
  };

  const openContactModal = (
    products: ProductI[] | ProductI,
    flowId: number,
  ) => {
    const handleConfirm = () => {
      if (!isActiveQuoteFlow(flowId) || !isQuotePhase("contact")) {
        return;
      }

      const overrides = readQuoteContactOverrides();
      const phoneCheck = validateQuoteContactPhone(overrides.phone);
      if (!phoneCheck.ok) {
        openQuoteModal("contact", {
          type: "warning",
          title: "Teléfono incorrecto",
          message: phoneCheck.error,
          showActions: true,
          confirmLabel: "Corregir",
          cancelLabel: "Cancelar",
          children: <QuoteContactFields onConfirm={handleConfirm} />,
          onConfirm: handleConfirm,
          onClose: () => {
            cancelQuoteFlow();
          },
        });
        return;
      }

      pendingWhatsAppE164Ref.current = phoneCheck.e164Digits;

      // Sale de contact antes de abrir ensamble/PDF para no quedar bloqueado.
      setQuotePhase("generating");
      closeOwnedModal();

      void (async () => {
        await waitForNextPaint();
        if (!isActiveQuoteFlow(flowId)) return;
        await continueQuoteAfterContact(products, overrides, flowId);
      })();
    };

    openQuoteModal("contact", {
      type: "info",
      title: "Datos de la cotización",
      message:
        "Indica nombre y/o teléfono para esta cotización (opcional). Si capturas teléfono, se abrirá WhatsApp al terminar.",
      showActions: true,
      confirmLabel: "Continuar",
      cancelLabel: "Cancelar",
      children: <QuoteContactFields onConfirm={handleConfirm} />,
      onConfirm: handleConfirm,
      onClose: () => {
        cancelQuoteFlow();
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
    openContactModal(products, flowId);
  };

  const { columns } = GridConfirmaProductos({
    isSmallScreen,
    formatCurrency,
    loadingRemoveProduct,
    removingProductKey,
    handleRemoveProduct,
    rowsConfirmProducts,
    setRowsConfirmProducts,
    isBuyNowFlow,
    updateBuyNowStore,
    changeCartLineQuantity,
    changeCartBranch,
    changingSucursal,
    beginChangingSucursal,
    endChangingSucursal,
  });

  const checkoutProducts = resolveCheckoutProducts(
    activeMode,
    buyNowProduct,
    dataCart,
  );
  const showAssemblyPasswordField = Boolean(
    needsAssemblyPassword(checkoutProducts, dataCategories),
  );

  return {
    rowsConfirmProducts,
    setRowsConfirmProducts,
    columns,
    loadingClearCar,
    loadingRemoveProduct,
    removingProductKey,
    changingSucursal,
    beginChangingSucursal,
    endChangingSucursal,
    loadingCotizacion:
      isGeneratingQuote || isSaving || isAwaitingAssemblyPassword,
    isBuyNowFlow,
    isMobileCheckout,
    handleShowModalVaciarCarrito,
    handleGenerateCotizacion,
    handleRemoveProduct,
    updateBuyNowStore,
    refreshCartFromServer,
    changeCartLineQuantity,
    changeCartBranch,
    requestPost,
    formatCurrency,
    showAssemblyPasswordField,
    assemblyPasswordError,
  };
};

export { AssemblyPasswordInput };
export default useConfirmaProductos;
