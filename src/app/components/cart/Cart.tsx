"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import "./cart.css";
import { ShoppingCart, Trash2, X } from "lucide-react";
import ProductI from "@/app/interfaces/products/product.interface";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, RefObject } from "react";
import { createPortal } from "react-dom";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useCart from "./useCart";
import type { CartOpenMode } from "./useCart";
import useCartSync from "@/app/hooks/useCartSync";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import LoadingButtonContent from "@/app/components/loadingButtonContent/LoadingButtonContent";
import useStorage from "@/app/services/useStorage";
import {
  findCartLine,
  resolveCartStoreId,
  resolveProductBranchDisplayStock,
  formatCartAvailabilityMeta,
} from "@/app/utils/cartLineHelpers";
import { isCheckoutLineUnavailable } from "@/app/utils/catalogLiveSync.utils";
import {
  clearCheckoutProgressStorage,
  setCheckoutStep,
  syncCheckoutFromProducts,
} from "@/app/utils/checkoutStorage";
import { CheckoutStep } from "@/app/components/timeline/checkoutSteps";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import { CartQtyInput } from "@/app/components/UI/CartQtyInput";
import useCartPagedList from "@/app/hooks/useCartPagedList";
import PaginationComponent from "@/app/components/pagination/PaginationComponent";
import Link from "next/link";
import { usePrefetchRoute } from "@/app/hooks/usePrefetchRoute";
import ImportQuoteBar from "./ImportQuoteBar";
import "./importQuoteBar.css";
import useImportQuoteToCart from "@/app/hooks/useImportQuoteToCart";
import { CART_COMPACT_MAX_WIDTH } from "@/app/utils/cartUiEvents";

export const Cart = () => {
  return <ImgWithFallback src="/carrito.png" loading="lazy" className="cart-icon-img" alt="" />;
};

function CartLoadingState({ rows = 3 }: { rows?: number }) {
  return (
    <div className="cart-loading" role="status" aria-label="Cargando carrito">
      <div className="cart-loading-spinner" aria-hidden />
      <p className="cart-loading-label">Cargando carrito</p>
      <div className="cart-loading-skeleton" aria-hidden>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="cart-loading-row">
            <div className="cart-loading-thumb" />
            <div className="cart-loading-lines">
              <div className="cart-loading-line cart-loading-line--title" />
              <div className="cart-loading-line cart-loading-line--meta" />
              <div className="cart-loading-line cart-loading-line--price" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const ModalCart = ({
  onMouseLeaveCart,
  closeCartNow,
  showDivCart,
  cartOpenMode,
  anchorRef,
  cancelCloseCart,
}: {
  onMouseLeaveCart: () => void;
  closeCartNow: () => void;
  showDivCart: boolean;
  cartOpenMode: CartOpenMode;
  anchorRef?: RefObject<HTMLElement | null>;
  cancelCloseCart?: () => void;
}) => {
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});
  const [bridgeStyle, setBridgeStyle] = useState<React.CSSProperties>({});
  const [isSidebar, setIsSidebar] = useState(() =>
    typeof window !== "undefined"
      ? window.innerWidth <= CART_COMPACT_MAX_WIDTH
      : false,
  );
  const [isAnchoredDesktop, setIsAnchoredDesktop] = useState(false);
  const [runCheckoutSync, setRunCheckoutSync] = useState(false);
  const { dataCart, setDataCart, buyNowProduct, hasToken, setDataNotification, setDataModal } =
    useTheContext();
  const {
    dataCartStorege,
    handleRemoveStorageDataCart,
    handleWriteStorageDataCart,
  } = useStorage();
  const { formatCurrency, onRouterLink, productsToShow, cancelRouteLoader } = useService();
  const {
    handleRemoveItemCart,
    handleConfirmEmptyCart,
    loadingRmAllCart,
    removingProductKey,
    cartLineKey,
  } = useCart();
  const { syncCartLineQuantity, refreshCartFromServer } = useCartSync();
  const { enterCartCheckout } = useCheckoutSession();
  const [updatingQtyKey, setUpdatingQtyKey] = useState<string | null>(null);
  const [goingToCheckout, setGoingToCheckout] = useState(false);

  usePrefetchRoute("/confirma-productos");

  const {
    page,
    items,
    totalPages,
    totalRows,
    summary,
    loading: loadingCartPage,
    ready,
    listError,
    isEmpty,
    setPage,
    refreshPage,
  } = useCartPagedList({ enabled: showDivCart });

  const cartHasItems =
    totalRows > 0 || (Array.isArray(dataCart) && dataCart.length > 0);
  const canImportQuote = Boolean(hasToken);

  const {
    quoteInput,
    setQuoteInput,
    loading: importingQuote,
    importQuote,
    alert: importQuoteAlert,
    clearAlert: clearImportQuoteAlert,
    pendingMergeQuote,
    confirmPendingMerge,
    cancelPendingMerge,
  } = useImportQuoteToCart({
    cartHasItems,
    onImported: async () => {
      await refreshPage();
    },
  });

  const prevCartPageRef = useRef(page);
  useEffect(() => {
    if (!showDivCart) {
      prevCartPageRef.current = page;
      return;
    }
    if (prevCartPageRef.current === page) return;
    prevCartPageRef.current = page;
    // El modal scrollea su body, no #scroll-container.
    const body = document.querySelector(
      ".cart-modal-body",
    ) as HTMLElement | null;
    body?.scrollTo({ top: 0, behavior: "smooth" });
  }, [page, showDivCart]);

  const itemCount = summary.quantityTotal;

  const hasAvailableLines = useMemo(
    () =>
      (dataCart?.length
        ? dataCart.some((item) => !isCheckoutLineUnavailable(item))
        : items.some((item) => !isCheckoutLineUnavailable(item))) ?? false,
    [dataCart, items],
  );

  useLayoutEffect(() => {
    if (!showDivCart || typeof window === "undefined") return;

    const updateLayout = () => {
      const sidebar = window.innerWidth <= CART_COMPACT_MAX_WIDTH;
      setIsSidebar(sidebar);

      if (sidebar || !anchorRef?.current) {
        setIsAnchoredDesktop(false);
        setPanelStyle({});
        setBridgeStyle({});
        return;
      }

      const rect = anchorRef.current.getBoundingClientRect();
      const viewportPad = 12;
      const gap = 8;
      const panelWidth = Math.min(560, window.innerWidth - viewportPad * 2);

      let left = rect.right - panelWidth;
      left = Math.max(
        viewportPad,
        Math.min(left, window.innerWidth - panelWidth - viewportPad),
      );

      const top = rect.bottom + gap;
      const availableHeight = window.innerHeight - top - viewportPad;
      const maxHeight = Math.min(520, availableHeight);
      const minHeight = Math.min(380, maxHeight);

      const bridgeLeft = Math.min(rect.left, left);
      const bridgeRight = Math.max(rect.right, left + panelWidth);

      setIsAnchoredDesktop(true);
      setPanelStyle({
        top,
        left,
        width: panelWidth,
        minHeight,
        maxHeight,
      });
      setBridgeStyle({
        top: Math.max(0, rect.bottom - 2),
        left: bridgeLeft,
        width: bridgeRight - bridgeLeft,
        height: gap + 4,
      });
    };

    updateLayout();
    window.addEventListener("resize", updateLayout);
    window.addEventListener("scroll", updateLayout, true);

    return () => {
      window.removeEventListener("resize", updateLayout);
      window.removeEventListener("scroll", updateLayout, true);
    };
  }, [showDivCart, anchorRef]);

  useEffect(() => {
    if (!showDivCart || typeof document === "undefined") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCartNow();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showDivCart, onMouseLeaveCart, closeCartNow]);

  useEffect(() => {
    if (!showDivCart || !isSidebar || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showDivCart, isSidebar]);

  const keepCartOpen = () => {
    cancelCloseCart?.();
  };

  const scheduleCartClose = () => {
    if (isSidebar) return;
    onMouseLeaveCart();
  };

  useEffect(() => {
    if (!runCheckoutSync) return;
    syncCheckoutFromProducts(buyNowProduct, dataCart ?? [], productsToShow);
    setRunCheckoutSync(false);
  }, [runCheckoutSync, buyNowProduct, dataCart, productsToShow]);

  const getItemQuantity = (product: ProductI) => {
    // Preferir qty de la página (payload fresco); dataCart puede ir un tick atrás.
    if (product.quantity != null) {
      return Number(product.quantity) || 1;
    }
    const itemStorage = dataCartStorege?.find(
      (item) =>
        String(item.idProduct) === String(product.idProduct) &&
        String(item.storeId ?? "") === String(product.storeId ?? ""),
    );
    if (itemStorage) return Number(itemStorage.quantity);

    const itemCart = dataCart?.find(
      (item) =>
        String(item.idProduct) === String(product.idProduct) &&
        String(item.storeId ?? "") === String(product.storeId ?? ""),
    );
    return Number(itemCart?.quantity ?? 1);
  };

  const updateQuantity = async (product: ProductI, delta: number) => {
    const storeId = resolveCartStoreId(product);
    const cartProduct = { ...product, storeId: storeId ?? undefined };
    const lineKey = `${cartProduct.idProduct}-${storeId ?? ""}`;
    if (updatingQtyKey === lineKey) return;

    const currentItem = findCartLine(dataCart, cartProduct) ?? cartProduct;

    const maxStock = resolveProductBranchDisplayStock(cartProduct);
    const nextQty = Math.max(
      1,
      Math.min(maxStock, Number(currentItem.quantity) + delta),
    );

    if (nextQty === Number(currentItem.quantity)) {
      if (delta > 0) {
        /*
        setDataNotification({
          open: true,
          type: "info",
          message: `Máximo disponible: ${maxStock} unidad${maxStock === 1 ? "" : "es"}`,
          handleClose: () =>
            setDataNotification((prev) => ({ ...prev, open: false })),
        });
        */
      }
      return;
    }

    if (hasToken) {
      setUpdatingQtyKey(lineKey);
      try {
        await syncCartLineQuantity(cartProduct, nextQty, {
          fullRefresh: false,
        });
      } finally {
        setUpdatingQtyKey(null);
      }
      return;
    }

    const updateItems = dataCart.map((item) => {
      const matches =
        String(item.idProduct) === String(product.idProduct) &&
        String(item.storeId ?? "") === String(product.storeId ?? "");
      if (!matches) return item;
      return { ...item, quantity: nextQty };
    });

    setDataCart(updateItems);
    handleWriteStorageDataCart(updateItems);
  };

  const setQuantityExact = async (product: ProductI, nextQty: number) => {
    const storeId = resolveCartStoreId(product);
    const cartProduct = { ...product, storeId: storeId ?? undefined };
    const lineKey = `${cartProduct.idProduct}-${storeId ?? ""}`;
    if (updatingQtyKey === lineKey) return;

    const currentItem = findCartLine(dataCart, cartProduct) ?? cartProduct;
    const maxStock = resolveProductBranchDisplayStock(cartProduct);
    const validQty = Math.max(1, Math.min(maxStock, nextQty));

    if (validQty === Number(currentItem.quantity)) {
      return;
    }

    if (hasToken) {
      setUpdatingQtyKey(lineKey);
      try {
        await syncCartLineQuantity(cartProduct, validQty, {
          fullRefresh: false,
        });
      } finally {
        setUpdatingQtyKey(null);
      }
      return;
    }

    const updateItems = dataCart.map((item) => {
      const matches =
        String(item.idProduct) === String(product.idProduct) &&
        String(item.storeId ?? "") === String(product.storeId ?? "");
      if (!matches) return item;
      return { ...item, quantity: validQty };
    });

    setDataCart(updateItems);
    handleWriteStorageDataCart(updateItems);
  };

  if (!showDivCart) return null;

  const backdropClickable = isSidebar || cartOpenMode === "click";

  const modal = (
    <>
      <div
        className={`cart-modal-backdrop ${backdropClickable ? "cart-modal-backdrop--clickable" : ""} ${isSidebar ? "cart-modal-backdrop--sidebar" : ""}`}
        role="presentation"
        onClick={backdropClickable ? closeCartNow : undefined}
      />
      {isAnchoredDesktop && (
        <div
          className="cart-modal-bridge"
          style={bridgeStyle}
          aria-hidden
          onMouseEnter={keepCartOpen}
          onMouseLeave={scheduleCartClose}
        />
      )}
      <div
        className={`cart-modal-panel ${isSidebar ? "cart-modal-panel--sidebar" : ""} ${isAnchoredDesktop ? "cart-modal-panel--anchored" : ""}`}
        style={isAnchoredDesktop ? panelStyle : undefined}
        role={isSidebar ? "complementary" : "dialog"}
        aria-modal={isSidebar ? undefined : true}
        aria-label="Mi carrito"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={keepCartOpen}
        onMouseLeave={scheduleCartClose}
      >
        <header className="cart-modal-header">
          <div>
            <h5 className="cart-modal-title">Mi carrito</h5>
            {itemCount > 0 ? (
              <p className="cart-modal-subtitle">
                {itemCount} producto{itemCount !== 1 ? "s" : ""}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="cart-modal-close"
            onClick={closeCartNow}
            aria-label="Cerrar carrito"
          >
            <X size={20} />
          </button>
        </header>

        {canImportQuote ? (
          <div className="cart-import-quote-wrap">
            <ImportQuoteBar
              compact
              quoteInput={quoteInput}
              onQuoteInputChange={setQuoteInput}
              onImport={importQuote}
              loading={importingQuote}
              alert={importQuoteAlert}
              onDismissAlert={clearImportQuoteAlert}
              pendingMerge={Boolean(pendingMergeQuote)}
              onConfirmMerge={confirmPendingMerge}
              onCancelMerge={cancelPendingMerge}
            />
          </div>
        ) : null}

        {totalRows > 0 ? (
          <div className="cart-empty-btn-wrap">
            <button
              type="button"
              className="cart-empty-btn"
              disabled={loadingRmAllCart}
              onClick={() => {
                handleConfirmEmptyCart(dataCart ?? items, async () => {
                  handleRemoveStorageDataCart();
                  clearCheckoutProgressStorage();
                  setCheckoutStep(null);
                  setRunCheckoutSync(true);
                  await refreshPage();
                  closeCartNow();
                });
              }}
            >
              <LoadingButtonContent loading={loadingRmAllCart} spinnerSize={18}>
                <span className="inline-flex items-center justify-center gap-2">
                  Vaciar todo
                  <Trash2 size={16} />
                </span>
              </LoadingButtonContent>
            </button>
          </div>
        ) : null}

        <div className="cart-modal-body contentCart">
          {!ready && loadingCartPage ? (
            <CartLoadingState />
          ) : listError ? (
            <div
              className="cart-empty-state"
              style={{ display: "grid", gap: 12 }}
              data-cy="cart-list-error"
            >
              <p className="cart-empty-title">{listError}</p>
              <button
                type="button"
                className="cart-checkout-btn"
                data-cy="cart-list-retry"
                onClick={() => void refreshPage()}
              >
                Reintentar
              </button>
            </div>
          ) : isEmpty ? (
            <div className="cart-empty-state">
              <ShoppingCart
                size={64}
                color="#d1d5db"
                style={{ margin: "0 auto", display: "block" }}
              />
              <p className="cart-empty-title">Tu carrito está vacío</p>
            </div>
          ) : (
            <div className="cart-items-list">
              {loadingCartPage && items.length === 0 ? (
                <CartLoadingState rows={2} />
              ) : null}
              {items.map((product: ProductI) => {
                const qty = getItemQuantity(product);
                const unavailable = isCheckoutLineUnavailable(product);
                const imageSrc =
                  (product as any).image_url?.[0] ||
                  (product as any).imageUrl?.[0];

                return (
                  <article
                    key={`${product.idProduct}-${product.storeId}`}
                    className={`cart-item-card${unavailable ? " cart-item-card--unavailable" : ""}`}
                    aria-disabled={unavailable}
                  >
                    {imageSrc ? (
                      <ImageWithFallback
                        src={imageSrc}
                        loading="lazy"
                        alt={product.name || "Producto"}
                        width={64}
                        height={64}
                        className="cart-item-image"
                        onClick={() => {
                          onRouterLink(`/detailsProduct/${product.idProduct}`);
                          closeCartNow();
                        }}
                      />
                    ) : (
                      <div
                        className="cart-item-image"
                        style={{ background: "var(--app-surface-muted)" }}
                      />
                    )}

                    <div className="cart-item-body">
                      <Link
                        href={`/detailsProduct/${product.idProduct}`}
                        className="cart-item-name-link"
                        onClick={(event) => {
                          event.preventDefault();
                          closeCartNow();
                          onRouterLink(`/detailsProduct/${product.idProduct}`);
                        }}
                      >
                        <h3 className="cart-item-name" title={product.name}>
                          {product.name}
                        </h3>
                      </Link>
                      <p className="cart-item-meta">
                        {formatCartAvailabilityMeta(product, { unavailable })}{" "}
                        · SKU: {product.sku}
                      </p>
                      <p className="cart-item-unit-price">
                        {formatCurrency(Number(product.price))} c/u
                      </p>

                      <div className="cart-item-footer">
                        <div className="cart-qty-control">
                          <CartQtyInput
                            qty={qty}
                            maxStock={resolveProductBranchDisplayStock(product)}
                            disabled={
                              unavailable ||
                              updatingQtyKey ===
                                `${product.idProduct}-${product.storeId}`
                            }
                            onChange={(newQty) =>
                              setQuantityExact(product, newQty)
                            }
                          />
                        </div>

                        <div className="cart-item-price-row">
                          <p className="cart-item-total">
                            {formatCurrency(Number(product.price) * qty)}
                          </p>
                          <button
                            type="button"
                            className="cart-remove-btn"
                            disabled={
                              removingProductKey === cartLineKey(product)
                            }
                            onClick={async () => {
                              if (
                                removingProductKey === cartLineKey(product)
                              ) {
                                return;
                              }
                              await handleRemoveItemCart(
                                dataCart?.length ? dataCart : items,
                                product,
                                closeCartNow,
                                { fullRefresh: false },
                              );
                            }}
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

              {totalPages > 1 ? (
                <div className="cart-pagination">
                  <PaginationComponent
                    count={totalPages}
                    page={page}
                    onChange={(_e, value) => setPage(value)}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        {totalRows > 0 && (
          <footer className="cart-modal-footer">
            <div className="cart-subtotal-row">
              <span className="cart-subtotal-label">Subtotal</span>
              <span className="cart-subtotal-value">
                {formatCurrency(Number(summary.subtotal))}
              </span>
            </div>
            <div className="cart-footer-actions">
              <button
                type="button"
                className="cart-btn-secondary"
                onClick={closeCartNow}
                data-cy="cart-continue-shopping"
              >
                Seguir comprando
              </button>
              <button
                type="button"
                className="cart-btn-primary"
                data-cy="cart-checkout"
                disabled={!hasAvailableLines || goingToCheckout}
                onClick={async () => {
                  if (!hasAvailableLines || goingToCheckout) return;
                  setGoingToCheckout(true);
                  try {
                    const fullCart = hasToken
                      ? await refreshCartFromServer({ force: true })
                      : (dataCart ?? items);
                    enterCartCheckout(fullCart.length ? fullCart : items);
                    closeCartNow();
                    onRouterLink("/confirma-productos");
                  } catch {
                    cancelRouteLoader();
                    setDataModal({
                      isOpen: true,
                      type: "error",
                      title: "No se pudo abrir el carrito",
                      message:
                        "Revisa tu conexión e intenta de nuevo en un momento.",
                      showActions: true,
                      onClose: () =>
                        setDataModal((prev) => ({ ...prev, isOpen: false })),
                      onConfirm: () =>
                        setDataModal((prev) => ({ ...prev, isOpen: false })),
                    });
                  } finally {
                    setGoingToCheckout(false);
                  }
                }}
              >
                <LoadingButtonContent loading={goingToCheckout}>
                  Ver carrito completo
                </LoadingButtonContent>
              </button>
            </div>
          </footer>
        )}
      </div>
    </>
  );

  if (typeof document === "undefined") return modal;

  return createPortal(modal, document.body);
};
