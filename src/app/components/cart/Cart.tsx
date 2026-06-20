"use client";

import "./cart.css";
import { Minus, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useCart from "./useCart";
import { MdAutorenew } from "react-icons/md";
import useCartSync from "@/app/hooks/useCartSync";
import useStorage from "@/app/services/useStorage";
import { CheckoutStep } from "../timeline/checkoutSteps";
import {
  CHECKOUT_STORAGE_KEYS,
  syncCheckoutProductsSnapshot,
} from "@/app/utils/checkoutStorage";
import ClientPortal from "../UI/ClientPortal/ClientPortal";
import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { cartStyles as s } from "./cartStyles";

const DESKTOP_BREAKPOINT = 997;
const MOBILE_BREAKPOINT = 640;
const CART_ANCHOR_GAP_PX = 8;
const CART_PANEL_WIDTH_PX = 520;

type CartAnchorPosition = {
  top: number;
  right: number;
  width: number;
};

export const Cart = () => {
  return (
    <img src="/carrito.png" loading="lazy" className="cart-icon-img" alt="" />
  );
};

function useViewport() {
  const [width, setWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1200,
  );

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return {
    width,
    isDesktop: width >= DESKTOP_BREAKPOINT,
    isMobile: width <= MOBILE_BREAKPOINT,
  };
}

function useCartAnchorPosition(isOpen: boolean, panelWidth: number) {
  const [anchor, setAnchor] = useState<CartAnchorPosition | null>(null);

  const updateAnchor = useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth < DESKTOP_BREAKPOINT) {
      setAnchor(null);
      return;
    }

    const anchorEl = document.querySelector<HTMLElement>(".cart-icon-anchor");
    if (!anchorEl) {
      setAnchor(null);
      return;
    }

    const width = Math.min(panelWidth, window.innerWidth - 24);
    const rect = anchorEl.getBoundingClientRect();
    let right = Math.round(window.innerWidth - rect.right);
    right = Math.max(12, Math.min(right, window.innerWidth - width - 12));

    setAnchor({
      top: Math.round(rect.bottom + CART_ANCHOR_GAP_PX),
      right,
      width,
    });
  }, [panelWidth]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setAnchor(null);
      return;
    }

    updateAnchor();
    window.addEventListener("resize", updateAnchor);
    window.addEventListener("scroll", updateAnchor, true);

    return () => {
      window.removeEventListener("resize", updateAnchor);
      window.removeEventListener("scroll", updateAnchor, true);
    };
  }, [isOpen, updateAnchor]);

  return anchor;
}

export const ModalCart = () => {
  const { dataCart, cartSummary, hasToken } = useTheContext();
  const { syncCartLineQuantity } = useCartSync();
  const [updatingQtyKey, setUpdatingQtyKey] = useState<string | null>(null);
  const {
    resetCheckoutProgress,
    activateCartCheckout,
  } = useStorage();
  const { formatCurrency, onRouterLink, totalPrice } = useService();
  const {
    handleRemoveItemCart,
    handleConfirmEmptyCart,
    loadingRmAllCart,
    closeCart,
    showDivCart,
    cartInteractionMode,
    onMouseEnterCart,
    onMouseLeaveCart,
  } = useCart();

  const { isDesktop, isMobile } = useViewport();
  const anchorPosition = useCartAnchorPosition(showDivCart, CART_PANEL_WIDTH_PX);

  const itemCount = cartSummary.itemCount;

  useEffect(() => {
    if (!showDivCart || typeof document === "undefined") return;

    const previousOverflow = document.body.style.overflow;
    if (cartInteractionMode === "click") {
      document.body.style.overflow = "hidden";
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showDivCart, cartInteractionMode, closeCart]);

  const getItemQuantity = (product: ProductI) => {
    const item = dataCart?.find(
      (entry) =>
        String(entry.idProduct) === String(product.idProduct) &&
        String(entry.storeId ?? "") === String(product.storeId ?? ""),
    );
    return item?.quantity ?? 1;
  };

  const updateQuantity = async (product: ProductI, delta: number) => {
    const lineKey = `${product.idProduct}-${product.storeId ?? ""}`;
    if (updatingQtyKey === lineKey) return;

    const currentItem = dataCart.find(
      (entry) =>
        String(entry.idProduct) === String(product.idProduct) &&
        String(entry.storeId ?? "") === String(product.storeId ?? ""),
    );
    if (!currentItem) return;

    const stockByStore =
      product?.product_stock?.find(
        (branch) => branch?.branchId === product?.storeId,
      )?.stock ?? Number(product?.stock ?? 0);

    const maxStock =
      Number(currentItem.providerId) !== 1
        ? stockByStore
        : Number(currentItem.stock);
    const nextQty = Math.max(
      1,
      Math.min(maxStock, Number(currentItem.quantity) + delta),
    );

    if (nextQty === Number(currentItem.quantity)) return;

    if (!hasToken) return;

    setUpdatingQtyKey(lineKey);
    try {
      await syncCartLineQuantity(product, nextQty);
    } finally {
      setUpdatingQtyKey(null);
    }
  };

  const proceedToCheckout = () => {
    activateCartCheckout();
    resetCheckoutProgress();
    localStorage.setItem(
      CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,
      String(CheckoutStep.CONFIRMAR_PRODUCTOS),
    );
    syncCheckoutProductsSnapshot(
      dataCart.map((p) => ({
        idProduct: p.idProduct,
        quantity: Number(p.quantity),
        storeId: p.storeId,
        providerId: p.providerId ?? null,
      })),
    );
    onRouterLink("/confirma-productos");
    closeCart();
  };

  const handleBackdropClick = () => {
    if (cartInteractionMode === "click") closeCart();
  };

  const panelStyle: React.CSSProperties = {
    ...s.panel,
    ...(anchorPosition
      ? {
          position: "fixed",
          top: anchorPosition.top,
          right: anchorPosition.right,
          width: anchorPosition.width,
          borderRadius: "12px",
        }
      : isMobile
        ? {
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            width: "100%",
            borderRadius: "16px 16px 0 0",
            maxHeight: "92vh",
          }
        : {
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "min(520px, calc(100vw - 32px))",
            borderRadius: "14px",
            maxHeight: "85vh",
          }),
  };

  if (!showDivCart) return null;

  return (
    <ClientPortal>
      <div
        className="cart-modal-backdrop"
        role="presentation"
        onClick={handleBackdropClick}
        onMouseEnter={
          cartInteractionMode === "hover" ? onMouseEnterCart : undefined
        }
        onMouseLeave={
          cartInteractionMode === "hover" ? onMouseLeaveCart : undefined
        }
      >
        <div
          className="cart-modal-panel"
          style={panelStyle}
          role="dialog"
          aria-modal="true"
          aria-label="Mi carrito"
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={
            cartInteractionMode === "hover" ? onMouseEnterCart : undefined
          }
          onMouseLeave={
            cartInteractionMode === "hover" ? onMouseLeaveCart : undefined
          }
        >
          {/* Header */}
          <header style={s.header}>
            <div style={s.headerTitleWrap}>
              <ShoppingCart size={24} color="#bb3d4b" />
              <div>
                <h5 style={s.headerTitle}>Mi carrito</h5>
                {itemCount > 0 ? (
                  <p style={s.headerSubtitle}>
                    {itemCount} producto{itemCount !== 1 ? "s" : ""}
                  </p>
                ) : null}
              </div>
            </div>

            <div style={s.headerActions}>
              {dataCart && dataCart.length > 0 ? (
                <button
                  type="button"
                  style={{
                    ...s.btnEmpty,
                    opacity: loadingRmAllCart ? 0.6 : 1,
                    cursor: loadingRmAllCart ? "not-allowed" : "pointer",
                  }}
                  disabled={loadingRmAllCart}
                  onClick={() => handleConfirmEmptyCart(dataCart, closeCart)}
                  aria-label="Vaciar carrito"
                >
                  {loadingRmAllCart ? (
                    <MdAutorenew size={18} className="the-spinner" />
                  ) : (
                    <Trash2 size={16} />
                  )}
                  {!isMobile ? <span>Vaciar todo</span> : null}
                </button>
              ) : null}

              <button
                type="button"
                className="cart-modal-close-btn"
                style={s.btnClose}
                onClick={closeCart}
                aria-label="Cerrar carrito"
              >
                <X size={20} />
              </button>
            </div>
          </header>

          {/* Body */}
          <div
            style={{
              ...s.body,
              maxHeight: isMobile ? "50vh" : isDesktop ? "380px" : "420px",
            }}
          >
            {!dataCart?.length ? (
              <div style={s.emptyState}>
                <ShoppingCart
                  size={64}
                  color="#d1d5db"
                  style={{ margin: "0 auto", display: "block" }}
                />
                <p style={s.emptyText}>Tu carrito está vacío</p>
              </div>
            ) : (
              <div style={s.itemsList}>
                {dataCart.map((product: ProductI) => {
                  if (product.stock == 0) return null;

                  const qty = getItemQuantity(product);
                  const stockByStore =
                    product?.product_stock?.find(
                      (branch) => branch?.branchId == product?.storeId,
                    )?.stock ?? product?.stock ?? 0;

                  const imageSrc =
                    (product as any).image_url?.[0] ||
                    (product as any).imageUrl?.[0];

                  return (
                    <article
                      key={`${product.idProduct}-${product.storeId}`}
                      style={{
                        ...s.itemCard,
                        ...(isMobile
                          ? { flexDirection: "column" as const }
                          : {}),
                      }}
                    >
                      {imageSrc ? (
                        <Image
                          src={imageSrc}
                          loading="lazy"
                          alt={product.name || "Producto"}
                          width={88}
                          height={88}
                          style={{
                            ...s.itemImage,
                            ...(isMobile
                              ? { width: "100%", height: "140px" }
                              : {}),
                          }}
                          onClick={() => {
                            onRouterLink(
                              `/detailsProduct/${product.idProduct}`,
                            );
                            closeCart();
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            ...s.itemImagePlaceholder,
                            ...(isMobile
                              ? { width: "100%", height: "140px" }
                              : {}),
                          }}
                        />
                      )}

                      <div style={s.itemInfo}>
                        <h3 style={s.itemName}>{product.name}</h3>
                        <p style={s.itemMeta}>
                          Disponibles: {stockByStore} piezas
                        </p>
                        <p style={s.itemMeta}>SKU: {product.sku}</p>

                        <div style={s.itemControlsRow}>
                          <div style={s.qtyControl}>
                            <button
                              type="button"
                              style={s.qtyBtn}
                              onClick={() => updateQuantity(product, -1)}
                              aria-label="Disminuir cantidad"
                            >
                              <Minus size={16} />
                            </button>
                            <span style={s.qtyValue}>{qty}</span>
                            <button
                              type="button"
                              style={{
                                ...s.qtyBtn,
                                opacity:
                                  Number(product?.providerId) !== 1
                                    ? qty >= Number(stockByStore)
                                      ? 0.4
                                      : 1
                                    : qty >= Number(product?.stock)
                                      ? 0.4
                                      : 1,
                                cursor:
                                  Number(product?.providerId) !== 1
                                    ? qty >= Number(stockByStore)
                                      ? "not-allowed"
                                      : "pointer"
                                    : qty >= Number(product?.stock)
                                      ? "not-allowed"
                                      : "pointer",
                              }}
                              disabled={
                                Number(product?.providerId) !== 1
                                  ? qty >= Number(stockByStore)
                                  : qty >= Number(product?.stock)
                              }
                              onClick={() => updateQuantity(product, 1)}
                              aria-label="Aumentar cantidad"
                            >
                              <Plus size={16} />
                            </button>
                          </div>

                          <div style={s.priceRow}>
                            <p style={s.itemPrice}>
                              {formatCurrency(
                                Number(product.price) * Number(qty),
                              )}
                            </p>
                            <button
                              type="button"
                              style={s.btnRemoveItem}
                              onClick={() =>
                                handleRemoveItemCart(
                                  dataCart,
                                  product,
                                  closeCart,
                                )
                              }
                              aria-label="Eliminar producto"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {dataCart && dataCart.length > 0 && (
            <footer style={s.footer}>
              <div style={s.subtotalRow}>
                <span>Subtotal:</span>
                <span>{formatCurrency(Number(totalPrice))}</span>
              </div>

              <div
                style={{
                  ...s.footerActions,
                  flexDirection: isMobile ? "column" : "row",
                }}
              >
                <button
                  type="button"
                  style={s.btnSecondary}
                  onClick={closeCart}
                >
                  Seguir comprando
                </button>
                <button
                  type="button"
                  style={s.btnPrimary}
                  onClick={proceedToCheckout}
                >
                  Proceder al pago
                </button>
              </div>
            </footer>
          )}
        </div>
      </div>
    </ClientPortal>
  );
};
