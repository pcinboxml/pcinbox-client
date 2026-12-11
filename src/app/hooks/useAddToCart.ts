"use client";

import { useCallback, useRef, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useCartSync from "./useCartSync";
import useCheckoutSession from "./useCheckoutSession";
import useCheckoutDraft from "./useCheckoutDraft";
import useConfirmDdrIncompatibility from "./useConfirmDdrIncompatibility";
import {
  validateTechSmartCartBranches,
} from "../utils/checkoutProviders";
import {
  AddToCartApiData,
  findCartLine,
  getCartLineKey,
  resolveCartStoreId,
  resolveProductMaxStock,
} from "../utils/cartLineHelpers";
import { rememberNewestCartLine } from "../utils/cartAddedOrder";
import {
  invalidateCartFetchCache,
  markCartMutationFetch,
} from "../utils/cartFetchCache";
import { bumpCartMutationEpoch } from "../utils/cartSyncBus";
import { handlePostAddToCartCheckout } from "../utils/postAddToCartCheckout";
import { openCartAuthRequiredModal } from "../utils/branchSelectorModal";
import { findDdrIncompatibility } from "../utils/componentCompatibility";
import {
  hasDdrOverrideAccepted,
  markDdrOverrideAccepted,
} from "../utils/ddrOverride";

type AddToCartOptions = {
  quantity?: number;
  quantityMode?: "increment" | "set";
  isDetails?: boolean;
  showFeedback?: boolean;
  /** Tras confirmar el modal de incompatibilidad DDR. */
  skipCompatibilityCheck?: boolean;
};

type AddToCartResult = {
  ok: boolean;
  reason?: "auth" | "stock" | "error" | "incompatible";
  data?: AddToCartApiData;
};

function normalizeAddQuantity(raw: unknown): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 1;
  return Math.floor(parsed);
}

export default function useAddToCart() {
  const {
    hasToken,
    dataCart,
    dataCategories,
    setDataModal,
    setDataNotification,
  } = useTheContext();
  const { requestPost } = useService();
  const { refreshCartFromServer } = useCartSync();
  const { clearBuyNow } = useCheckoutSession();
  const { getDraft } = useCheckoutDraft();
  const { confirmDdrIncompatibility } = useConfirmDdrIncompatibility();
  const [loadingKeys, setLoadingKeys] = useState<Record<string, boolean>>({});
  const addingKeysRef = useRef<Set<string>>(new Set());
  const addToCartRef = useRef<
    (product: ProductI, options?: AddToCartOptions) => Promise<AddToCartResult>
  >(async () => ({ ok: false, reason: "error" }));

  const showToast = useCallback(
    (message: string, type: "success" | "info" | "warning" = "success") => {
      setDataNotification({
        open: true,
        type,
        message,
        handleClose: () =>
          setDataNotification((prev) => ({
            ...prev,
            open: false,
          })),
      });
    },
    [setDataNotification],
  );

  const showAuthModal = useCallback(() => {
    openCartAuthRequiredModal(setDataModal, { replaceCurrent: true });
  }, [setDataModal]);

  const isAdding = useCallback(
    (product: Pick<ProductI, "idProduct" | "storeId">) =>
      Boolean(loadingKeys[getCartLineKey(product)]),
    [loadingKeys],
  );

  const addToCart = useCallback(
    async (
      product: ProductI,
      options: AddToCartOptions = {},
    ): Promise<AddToCartResult> => {
      const {
        quantity: rawQuantity = 1,
        quantityMode = "increment",
        isDetails = false,
        showFeedback = true,
        skipCompatibilityCheck = false,
      } = options;

      const quantity = normalizeAddQuantity(rawQuantity);
      const storeId = resolveCartStoreId(product);
      const cartProduct: ProductI = { ...product, storeId: storeId ?? undefined };
      const lineKey = getCartLineKey(cartProduct);

      // Sesión aún sin confirmar (recarga): no mostrar el modal de login a un usuario ya logueado.
      if (hasToken === null) {
        return { ok: false, reason: "error" };
      }

      if (!hasToken) {
        showAuthModal();
        return { ok: false, reason: "auth" };
      }

      if (addingKeysRef.current.has(lineKey) || loadingKeys[lineKey]) {
        return { ok: false, reason: "error" };
      }

      const maxStock = resolveProductMaxStock(cartProduct);
      if (maxStock <= 0) {
        if (showFeedback) {
          showToast("Este producto no tiene stock disponible", "warning");
        }
        return { ok: false, reason: "stock" };
      }

      const techSmartBranchError = validateTechSmartCartBranches([cartProduct]);
      if (techSmartBranchError) {
        if (showFeedback) {
          showToast(techSmartBranchError, "warning");
        }
        return { ok: false, reason: "error" };
      }

      if (!skipCompatibilityCheck && !hasDdrOverrideAccepted(cartProduct.idProduct)) {
        const conflict = findDdrIncompatibility(
          cartProduct,
          dataCart,
          dataCategories,
        );
        if (conflict) {
          confirmDdrIncompatibility({
            conflict,
            onConfirmContinue: async () => {
              markDdrOverrideAccepted(cartProduct.idProduct);
              await addToCartRef.current(product, {
                ...options,
                skipCompatibilityCheck: true,
              });
            },
          });
          return { ok: false, reason: "incompatible" };
        }
      }

      addingKeysRef.current.add(lineKey);
      setLoadingKeys((prev) => ({ ...prev, [lineKey]: true }));

      try {
        clearBuyNow();
        if (!findCartLine(dataCart, cartProduct)) {
          rememberNewestCartLine(cartProduct);
        }

        const resp = await requestPost(
          {
            idProduct: Number(cartProduct.idProduct),
            quantity,
            price: cartProduct.price,
            storeId: storeId,
            isDetails,
            quantityMode,
          },
          "/cart/addProduct",
        );

        if (resp?.status === 200) {
          bumpCartMutationEpoch();
          invalidateCartFetchCache();
          markCartMutationFetch();
          const cartItems = await refreshCartFromServer({ force: true });
          const apiData = (resp.data?.data ?? {}) as AddToCartApiData & {
            alreadyAtMax?: boolean;
          };

          if (showFeedback) {
            const inCart = apiData.quantity ?? findCartLine(dataCart, cartProduct)?.quantity ?? quantity;
            const max = apiData.maxStock ?? maxStock;

            if (apiData.alreadyAtMax || (apiData.stockLimitReached && (apiData.quantityAdded ?? 0) <= 0)) {
              showToast(
                `Ya tienes ${inCart} de ${max} unidades disponibles en tu carrito`,
                "info",
              );
            } else if (apiData.stockLimitReached && (apiData.quantityAdded ?? 0) > 0) {
              showToast(
                `Agregado. Ahora tienes ${inCart} de ${max} disponibles`,
                "info",
              );
            } else if ((apiData.quantityAdded ?? quantity) > 0) {
              const label = cartProduct.name?.trim() || "Producto";
              showToast(`${label} — ${inCart} en el carrito`, "success");
            }
          }

          // Mismo bloque configurado → sync snapshot.
          // Bloque(s) nuevo(s) → sin modal aquí; aviso en forma-de-pago / resumen.
          void handlePostAddToCartCheckout({
            products: cartItems,
            hasToken,
            getDraft: () => getDraft({ force: true }),
          });

          return { ok: true, data: apiData };
        }

        return { ok: false, reason: "error" };
      } catch (error: any) {
        const serverMessage =
          error?.response?.data?.message ||
          error?.response?.message ||
          error?.message;

        const isStockMessage =
          typeof serverMessage === "string" &&
          /máximo|disponible|stock/i.test(serverMessage);

        if (showFeedback) {
          if (isStockMessage) {
            showToast(serverMessage, "info");
          } else {
            setDataModal({
              isOpen: true,
              title: "No se pudo agregar al carrito",
              type: "error",
              message:
                serverMessage ||
                "Ocurrió un error al actualizar el carrito. Intenta de nuevo.",
              showActions: true,
              onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
          }
        }

        return { ok: false, reason: isStockMessage ? "stock" : "error" };
      } finally {
        addingKeysRef.current.delete(lineKey);
        setLoadingKeys((prev) => {
          const next = { ...prev };
          delete next[lineKey];
          return next;
        });
      }
    },
    [
      clearBuyNow,
      confirmDdrIncompatibility,
      dataCart,
      dataCategories,
      getDraft,
      hasToken,
      loadingKeys,
      refreshCartFromServer,
      requestPost,
      showAuthModal,
      showToast,
      setDataModal,
    ],
  );

  addToCartRef.current = addToCart;

  return {
    addToCart,
    isAdding,
    getCartLineKey,
    findCartLine,
    resolveProductMaxStock,
    resolveCartStoreId,
  };
}
