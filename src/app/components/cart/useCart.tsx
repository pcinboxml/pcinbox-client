"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useStorage from "@/app/services/useStorage";
import useCartSync from "@/app/hooks/useCartSync";
import { resetCartSummary } from "@/app/utils/cartSync";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

const CART_LEAVE_DELAY_MS = 220;

export type CartInteractionMode = "hover" | "click";

type CartUIContextValue = {
  handleRemoveItemCart: (
    dataCartProp: ProductI[],
    productProp: ProductI,
    onCloseCart?: () => void,
  ) => Promise<void>;
  handleRemoveAllCart: (
    dataCartProp: ProductI[],
    onCloseCart?: () => void,
  ) => Promise<void>;
  handleConfirmEmptyCart: (
    dataCartProp: ProductI[],
    onCloseCart?: () => void,
  ) => void;
  loadingRmAllCart: boolean;
  showDivCart: boolean;
  cartInteractionMode: CartInteractionMode;
  onMouseEnterCart: () => void;
  onMouseLeaveCart: () => void;
  openCart: () => void;
  toggleCart: () => void;
  closeCart: () => void;
  addProductFromStorage: () => Promise<void>;
};

const CartUIContext = createContext<CartUIContextValue | null>(null);

function useCartState(): CartUIContextValue {
  const { setDataCart, setDataModal, hasToken, setCartSummary } = useTheContext();
  const { requestPost } = useService();
  const { refreshCartFromServer } = useCartSync();
  const {
    handleWriteStorageDataCart,
    handleRemoveStorageDataCart,
    clearCheckoutState,
  } = useStorage();

  const [showDivCart, setShowDivCart] = useState<boolean>(false);
  const [loadingRmAllCart, setLoadingRmAllCart] = useState<boolean>(false);
  const [cartInteractionMode, setCartInteractionMode] =
    useState<CartInteractionMode>("hover");
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const updateMode = () => {
      const prefersTouch =
        typeof window !== "undefined" &&
        window.matchMedia("(max-width: 996px)").matches;
      setCartInteractionMode(prefersTouch ? "click" : "hover");
    };

    updateMode();
    window.addEventListener("resize", updateMode);
    return () => window.removeEventListener("resize", updateMode);
  }, []);

  const cancelLeaveTimer = useCallback(() => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const openCart = useCallback(() => {
    cancelLeaveTimer();
    setShowDivCart(true);
  }, [cancelLeaveTimer]);

  const toggleCart = useCallback(() => {
    cancelLeaveTimer();
    setShowDivCart((prev) => !prev);
  }, [cancelLeaveTimer]);

  const closeCart = useCallback(() => {
    cancelLeaveTimer();
    setShowDivCart(false);
  }, [cancelLeaveTimer]);

  const onMouseEnterCart = useCallback(() => {
    if (cartInteractionMode !== "hover") return;
    cancelLeaveTimer();
    setShowDivCart(true);
  }, [cancelLeaveTimer, cartInteractionMode]);

  const onMouseLeaveCart = useCallback(() => {
    if (cartInteractionMode !== "hover") return;
    cancelLeaveTimer();
    leaveTimerRef.current = setTimeout(() => {
      setShowDivCart(false);
    }, CART_LEAVE_DELAY_MS);
  }, [cancelLeaveTimer, cartInteractionMode]);

  const syncCartAfterRemove = async (remaining: ProductI[]) => {
    if (remaining.length === 0) {
      handleRemoveStorageDataCart();
      resetCartSummary(setCartSummary);
    } else {
      const items = await refreshCartFromServer();
      if (items?.length) {
        handleWriteStorageDataCart(items);
      }
    }
  };

  const handleRemoveItemCart = async (
    dataCartProp: ProductI[],
    productProp: ProductI,
    onCloseCart?: () => void,
  ) => {
    const matchesItem = (item: ProductI) =>
      String(item.idProduct) === String(productProp.idProduct) &&
      String(item.storeId ?? "") === String(productProp.storeId ?? "");

    if (hasToken) {
      try {
        const resp = await requestPost(
          {
            idProduct: productProp.idProduct,
            storeId: productProp.storeId ?? null,
          },
          "/cart/removeProduct",
        );

        if (resp && resp.status === 200) {
          const removeProduct = dataCartProp.filter((item) => !matchesItem(item));
          await syncCartAfterRemove(removeProduct);
          if (removeProduct.length === 0) {
            onCloseCart?.();
          }
        }
      } catch (error: any) {
        setDataModal({
          isOpen: true,
          title: "Error",
          type: "error",
          message: error.response?.message || error.message,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      }
      return;
    }

    const removeProductStorage = dataCartProp.filter((item) => !matchesItem(item));
    if (removeProductStorage.length === 0) {
      handleRemoveStorageDataCart();
      resetCartSummary(setCartSummary);
    } else {
      handleWriteStorageDataCart(removeProductStorage);
    }
    if (removeProductStorage.length === 0) {
      onCloseCart?.();
    }
  };

  const addProductFromStorage = async () => {
    const pending = (
      await import("../../utils/cartSync")
    ).readPendingLocalCartRefs();

    if (pending.length === 0) return;

    try {
      const getStatus = await requestPost(
        { dataCart: pending },
        "/cart/addProductFromStorage",
        { silent: true },
      );

      if (getStatus?.status === 200) {
        (
          await import("../../utils/cartSync")
        ).clearPendingLocalCartRefs();
        await refreshCartFromServer({ silent: true });
      }
    } catch {
      // Sin sesión o error de red
    }
  };

  const executeEmptyCart = async (
    dataCartProp: ProductI[],
    onCloseCart?: () => void,
  ) => {
    if (hasToken) {
      try {
        setLoadingRmAllCart(true);
        const resp = await requestPost(
          { dataCart: dataCartProp },
          "/cart/removeAllCart",
        );

        if (resp?.status === 200) {
          clearCheckoutState();
          handleRemoveStorageDataCart();
          resetCartSummary(setCartSummary);
          onCloseCart?.();
        }
      } catch {
        setDataModal({
          isOpen: true,
          message: "Ocurrió un error al vaciar el carrito",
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

    clearCheckoutState();
    handleRemoveStorageDataCart();
    resetCartSummary(setCartSummary);
    onCloseCart?.();
  };

  const handleConfirmEmptyCart = (
    dataCartProp: ProductI[],
    onCloseCart?: () => void,
  ) => {
    setDataModal({
      isOpen: true,
      message:
        "¿Estás seguro de que deseas eliminar todos los productos del carrito?",
      title: "Vaciar carrito",
      type: "warning",
      showActions: true,
      confirmLabel: "Sí, eliminar todo",
      cancelLabel: "No, conservar",
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
        void executeEmptyCart(dataCartProp, onCloseCart);
      },
    });
  };

  return {
    handleRemoveItemCart,
    handleRemoveAllCart: executeEmptyCart,
    handleConfirmEmptyCart,
    loadingRmAllCart,
    showDivCart,
    cartInteractionMode,
    onMouseEnterCart,
    onMouseLeaveCart,
    openCart,
    toggleCart,
    closeCart,
    addProductFromStorage,
  };
}

export function CartUIProvider({ children }: { children: ReactNode }) {
  const value = useCartState();
  return (
    <CartUIContext.Provider value={value}>{children}</CartUIContext.Provider>
  );
}

const useCart = () => {
  const ctx = useContext(CartUIContext);
  if (!ctx) {
    throw new Error("useCart debe usarse dentro de CartUIProvider");
  }
  return ctx;
};

export default useCart;
