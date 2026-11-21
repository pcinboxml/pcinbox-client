"use client";
import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useStorage from "@/app/services/useStorage";
import useCartSync from "@/app/hooks/useCartSync";
import useCheckoutDraft from "@/app/hooks/useCheckoutDraft";
import useConfirmEmptyCart from "@/app/hooks/useConfirmEmptyCart";
import { clearCheckoutProgressStorage } from "@/app/utils/checkoutStorage";
import { CART_OPEN_EVENT } from "@/app/utils/cartUiEvents";
import { useEffect, useRef, useState } from "react";

export type CartOpenMode = "hover" | "click" | null;

type UseCartOptions = {
  /** Solo el host del ModalCart debe escuchar `requestOpenCart()`. */
  listenOpenRequests?: boolean;
};

const useCart = (options: UseCartOptions = {}) => {
  const { listenOpenRequests = false } = options;
  const { setDataCart, setDataModal, hasToken } = useTheContext();
  const { requestPost } = useService();
  const { handleWriteStorageDataCart, handleRemoveStorageDataCart } =
    useStorage();
  const { refreshCartFromServer, clearCartEverywhere, removeCartLine } =
    useCartSync();
  const { confirmEmptyCart } = useConfirmEmptyCart();
  const { clearDraft } = useCheckoutDraft();

  const [showDivCart, setShowDivCart] = useState<boolean>(false);
  const [cartOpenMode, setCartOpenMode] = useState<CartOpenMode>(null);
  const [loadingRmAllCart, setLoadingRmAllCart] = useState<boolean>(false);
  const [removingProductKey, setRemovingProductKey] = useState<string | null>(
    null,
  );
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const removingKeysRef = useRef<Set<string>>(new Set());
  const hasTokenRef = useRef(hasToken);
  hasTokenRef.current = hasToken;

  const cartLineKey = (product: ProductI) =>
    `${String(product.idProduct)}:${String(product.storeId ?? "")}`;

  const openCart = (mode: CartOpenMode = "hover") => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setCartOpenMode(mode);
    setShowDivCart(true);
    if (hasTokenRef.current) {
      void refreshCartFromServer({ force: false });
    }
  };

  useEffect(() => {
    if (!listenOpenRequests) return;
    const onRequestOpen = () => openCart("click");
    window.addEventListener(CART_OPEN_EVENT, onRequestOpen);
    return () => window.removeEventListener(CART_OPEN_EVENT, onRequestOpen);
    // openCart usa refs; solo re-suscribir si cambia el flag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenOpenRequests]);

  const onMouseEnterCart = () => {
    openCart("hover");
  };

  const closeCartNow = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setCartOpenMode(null);
    setShowDivCart(false);
  };

  const onMouseLeaveCart = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setCartOpenMode(null);
      setShowDivCart(false);
      closeTimerRef.current = null;
    }, 220);
  };

  const cancelCloseCart = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const toggleCart = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setShowDivCart((prev) => {
      const next = !prev;
      setCartOpenMode(next ? "click" : null);
      if (next && hasToken) {
        void refreshCartFromServer({ force: false });
      }
      return next;
    });
  };

  const handleRemoveItemCart = async (
    dataCartProp: ProductI[],
    productProp: ProductI,
    handleRemoveItemCartProp: any,
    options: { fullRefresh?: boolean } = {},
  ) => {
    const fullRefresh = options.fullRefresh ?? true;
    const lineKey = cartLineKey(productProp);

    if (removingKeysRef.current.has(lineKey)) return;
    removingKeysRef.current.add(lineKey);
    setRemovingProductKey(lineKey);

    try {
      if (hasToken) {
        try {
          const remaining = await removeCartLine(productProp, {
            fullRefresh,
            suppressErrorModal: true,
          });

          if (!fullRefresh) {
            if (remaining.length === 0) {
              handleRemoveItemCartProp?.();
            }
            return remaining;
          }

          if (remaining.length === 0) {
            handleRemoveItemCartProp();
          }
          return remaining;
        } catch (error: any) {
          setDataModal({
            isOpen: true,
            title: "Error",
            type: "error",
            message:
              error?.message ||
              error?.response?.message ||
              "No se pudo eliminar el producto",
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        }
        return;
      }

      const removeProductStorage = dataCartProp.filter(
        (item: ProductI) =>
          !(
            String(item.idProduct) === String(productProp.idProduct) &&
            String(item.storeId ?? "") === String(productProp.storeId ?? "")
          ),
      );

      setDataCart(removeProductStorage);
      handleWriteStorageDataCart(removeProductStorage);

      if (removeProductStorage.length === 0) {
        setShowDivCart(false);
        handleRemoveItemCartProp?.();
      }
    } finally {
      removingKeysRef.current.delete(lineKey);
      setRemovingProductKey((prev) => (prev === lineKey ? null : prev));
    }
  };

  const addProductFromStorage = async () => {
    const { readLocalCartStorage } = await import("@/app/utils/cartSync");
    const storage = readLocalCartStorage();
    if (storage.length === 0) return;

    try {
      const getStatus = await requestPost(
        { dataCart: storage },
        "/cart/addProductFromStorage",
      );

      if (getStatus?.status === 200) {
        const { clearLocalCartStorage } = await import("@/app/utils/cartSync");
        clearLocalCartStorage();
        await refreshCartFromServer();
      }
    } catch {
      // Sin sesión o error de red
    }
  };

  const handleRemoveAllCart = async (
    dataCartProp: ProductI[],
    onMouseLeaveCartProp: any,
  ) => {
    if (hasToken) {
      try {
        setLoadingRmAllCart(true);
        await clearCartEverywhere();
        handleRemoveStorageDataCart();
        clearCheckoutProgressStorage();
        await clearDraft();
        onMouseLeaveCartProp();
      } catch {
        setDataModal({
          isOpen: true,
          message: "Ocurrió un error al borrar el carrito",
          title: "Error",
          type: "error",
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      } finally {
        setLoadingRmAllCart(false);
      }
      return;
    }

    handleRemoveStorageDataCart();
    clearCheckoutProgressStorage();
    onMouseLeaveCartProp?.();
  };

  const handleConfirmEmptyCart = (
    dataCartProp: ProductI[],
    onCloseCart?: () => void,
  ) => {
    confirmEmptyCart({
      onConfirmEmpty: () => handleRemoveAllCart(dataCartProp, onCloseCart),
    });
  };

  return {
    handleRemoveItemCart,
    loadingRmAllCart,
    removingProductKey,
    cartLineKey,
    showDivCart,
    cartOpenMode,
    openCart,
    onMouseEnterCart,
    onMouseLeaveCart,
    closeCartNow,
    cancelCloseCart,
    toggleCart,
    addProductFromStorage,
    handleRemoveAllCart,
    handleConfirmEmptyCart,
  };
};

export default useCart;
