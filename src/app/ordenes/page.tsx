"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import styles from "./ordenes.module.css";
import EmptyState from "../components/emptyState/EmptyState";
import { Trash2 } from "lucide-react";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import useStorage from "../services/useStorage";
import useCart from "../components/cart/useCart";
import useCartSync from "../hooks/useCartSync";
import useCartPagedList from "../hooks/useCartPagedList";
import { CartQtyInput } from "../components/UI/CartQtyInput";
import ProductI from "../interfaces/products/product.interface";
import { CheckoutStep } from "../components/timeline/checkoutSteps";
import { useEffect, useMemo, useState } from "react";
import {
  clearCheckoutProgressStorage,
  setCheckoutStep,
  syncCheckoutFromProducts,
} from "../utils/checkoutStorage";
import {
  formatCartAvailabilityMeta,
  resolveProductBranchDisplayStock,
} from "../utils/cartLineHelpers";
import { useStickyCheckoutActions } from "../hooks/useStickyCheckoutActions";
import PaginationComponent from "../components/pagination/PaginationComponent";
import { useScrollOnPaginationChange } from "../components/pagination/useScrollOnPaginationChange";
import { LIST_RESULTS_HEADER_ID } from "../utils/scrollUtils";
import Link from "next/link";
import useCheckoutSession from "../hooks/useCheckoutSession";
import useAuthGuard from "../hooks/useAuthGuard";
import { usePrefetchRoute } from "../hooks/usePrefetchRoute";
import ImportQuoteBar from "../components/cart/ImportQuoteBar";
import "../components/cart/importQuoteBar.css";
import useImportQuoteToCart from "../hooks/useImportQuoteToCart";
import useGenerateCartQuote from "../hooks/useGenerateCartQuote";
import AssemblyPasswordInput from "../components/checkout/AssemblyPasswordInput";

const Ordenes = () => {
  const { isAuthenticated } = useAuthGuard({ required: false });
  const [runCheckoutSync, setRunCheckoutSync] = useState<boolean>(false);
  const { bottomSentinelRef, stickyActionsClassName } =
    useStickyCheckoutActions();

  const { dataCart, setDataCart, buyNowProduct, hasToken } = useTheContext();
  const {
    dataCartStorege,
    handleRemoveStorageDataCart,
    handleWriteStorageDataCart,
  } = useStorage();
  const { formatCurrency, onRouterLink, productsToShow, cancelRouteLoader } = useService();
  const {
    handleRemoveItemCart,
    loadingRmAllCart,
    handleConfirmEmptyCart,
  } = useCart();
  const { syncCartLineQuantity, refreshCartFromServer } = useCartSync();
  const { enterCartCheckout } = useCheckoutSession();
  const [goingToCheckout, setGoingToCheckout] = useState(false);
  const [generatingQuote, setGeneratingQuote] = useState(false);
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
  } = useCartPagedList({ enabled: isAuthenticated === true });

  const cartHasItems =
    totalRows > 0 || (Array.isArray(dataCart) && dataCart.length > 0);
  const canImportQuote = Boolean(hasToken);

  const {
    quoteInput,
    setQuoteInput,
    loading: importingQuote,
    importQuote,
  } = useImportQuoteToCart({
    cartHasItems,
    onImported: async () => {
      await refreshPage();
    },
  });

  const {
    loadingCotizacion,
    handleGenerateCotizacion,
    needsAssemblyPasswordFor,
    ordenesAssemblyPasswordInputId,
  } = useGenerateCartQuote();

  const showAssemblyPasswordField = useMemo(() => {
    const products = (dataCart?.length ? dataCart : items) ?? [];
    return Boolean(needsAssemblyPasswordFor(products));
  }, [dataCart, items, needsAssemblyPasswordFor]);

  useScrollOnPaginationChange(page);

  useEffect(() => {
    if (!runCheckoutSync) return;
    syncCheckoutFromProducts(buyNowProduct, dataCart ?? [], productsToShow);
    setRunCheckoutSync(false);
  }, [runCheckoutSync, buyNowProduct, dataCart, productsToShow]);

  const getItemQuantity = (product: ProductI) => {
    if (product.quantity != null) {
      return Number(product.quantity) || 1;
    }
    const itemStorage = dataCartStorege?.find(
      (item) =>
        item.idProduct === product.idProduct &&
        item.storeId === product.storeId,
    );
    if (itemStorage) return Number(itemStorage.quantity);
    const itemCart = dataCart?.find(
      (item) =>
        item.idProduct === product.idProduct &&
        item.storeId === product.storeId,
    );
    if (itemCart) return Number(itemCart.quantity);
    return 1;
  };

  const goToProduct = (product: ProductI) => {
    localStorage.setItem("product", JSON.stringify(product));
    onRouterLink(`/detailsProduct/${product.idProduct}`);
  };

  return (
    <section className={styles.section}>
      <div className={styles.sidebar}>
        <SidebarMiCuenta />
      </div>

      <div className={styles.panel}>
        <h1 id={LIST_RESULTS_HEADER_ID} className={styles.title}>
          Carrito de compras
        </h1>

        {canImportQuote ? (
          <div className={styles.importQuoteWrap}>
            <ImportQuoteBar
              quoteInput={quoteInput}
              onQuoteInputChange={setQuoteInput}
              onImport={importQuote}
              loading={importingQuote}
            />
          </div>
        ) : null}

        <div className={styles.listScroll}>
          {!ready && loadingCartPage ? (
            <div className={styles.emptyState}>
              <p>Cargando…</p>
            </div>
          ) : listError ? (
            <div
              className={styles.emptyState}
              style={{ display: "grid", gap: 12 }}
              data-cy="cart-page-list-error"
            >
              <p>{listError}</p>
              <button
                type="button"
                data-cy="cart-page-list-retry"
                onClick={() => void refreshPage()}
              >
                Reintentar
              </button>
            </div>
          ) : isEmpty ? (
            <EmptyState
              title="Tu carrito está vacío"
              description="Explora el catálogo y agrega productos para continuar."
              icon="orders"
            />
          ) : (
            <div className={styles.list}>
              {loadingCartPage && items.length === 0 ? (
                <p className={styles.meta}>Cargando…</p>
              ) : null}

              {items.map((product: ProductI) => {
                const qty = getItemQuantity(product);
                const imageSrc =
                  (product as any).image_url?.[0] ||
                  (product as any).imageUrl?.[0];

                return (
                  <article
                    key={`${product.idProduct}-${product.storeId}`}
                    className={styles.card}
                  >
                    <button
                      type="button"
                      className={styles.thumbWrap}
                      onClick={() => goToProduct(product)}
                      aria-label={`Ver detalle de ${product.name}`}
                    >
                      {imageSrc ? (
                        <ImgWithFallback
                          src={imageSrc}
                          loading="lazy"
                          alt={product.name || "Producto"}
                          className={styles.thumb}
                        />
                      ) : null}
                    </button>

                    <div className={styles.body}>
                      <Link
                        href={`/detailsProduct/${product.idProduct}`}
                        className={styles.nameLink}
                      >
                        <h3 className={styles.name} title={product.name}>
                          {product.name}
                        </h3>
                      </Link>
                      <p className={styles.meta}>
                        {formatCartAvailabilityMeta(product)}.
                      </p>
                      <p className={styles.meta}>SKU: {product.sku}</p>

                      <div className={styles.footer}>
                        <CartQtyInput
                          qty={qty}
                          maxStock={resolveProductBranchDisplayStock(product)}
                          disabled={false}
                          onChange={async (newQty) => {
                            const stockByStore =
                              resolveProductBranchDisplayStock(product);
                            const validQty = Math.max(
                              1,
                              Math.min(stockByStore, newQty),
                            );
                            if (hasToken) {
                              await syncCartLineQuantity(product, validQty, {
                                fullRefresh: false,
                              });
                            } else {
                              const updateItems = (dataCart ?? []).map(
                                (item) => {
                                  if (
                                    item.idProduct === product.idProduct &&
                                    item.storeId === product.storeId
                                  ) {
                                    return { ...item, quantity: validQty };
                                  }
                                  return item;
                                },
                              );
                              setDataCart(updateItems);
                              handleWriteStorageDataCart(updateItems);
                            }
                          }}
                        />

                        <div className={styles.priceRow}>
                          <p className={styles.price}>
                            {formatCurrency(Number(product.price) * qty)}
                          </p>
                          <button
                            type="button"
                            className={styles.removeBtn}
                            aria-label="Eliminar producto"
                            onClick={async () => {
                              await handleRemoveItemCart(
                                dataCart?.length ? dataCart : items,
                                product,
                                () => {},
                                { fullRefresh: false },
                              );
                            }}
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
                <div className={styles.pagination}>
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
          <>
            <div className={`${styles.summary} ${stickyActionsClassName}`}>
              <div className={styles.subtotalRow}>
                <span>Subtotal:</span>
                <span>{formatCurrency(Number(summary.subtotal))}</span>
              </div>

              {showAssemblyPasswordField ? (
                <div className={styles.assemblyPwdWrap}>
                  <AssemblyPasswordInput
                    inputId={ordenesAssemblyPasswordInputId}
                  />
                </div>
              ) : null}

              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.emptyCartBtn}
                  disabled={loadingRmAllCart}
                  data-cy="checkout-empty-cart"
                  onClick={() => {
                    handleConfirmEmptyCart(dataCart ?? items, async () => {
                      handleRemoveStorageDataCart();
                      clearCheckoutProgressStorage();
                      setCheckoutStep(null);
                      setRunCheckoutSync(true);
                      await refreshPage();
                    });
                  }}
                >
                  <LoadingButtonContent loading={loadingRmAllCart} spinnerSize={20}>
                    <span className="inline-flex items-center justify-center gap-2">
                      Vaciar carrito
                      <Trash2 size={18} />
                    </span>
                  </LoadingButtonContent>
                </button>

                <button
                  type="button"
                  className={styles.quoteBtn}
                  disabled={loadingCotizacion || generatingQuote}
                  data-cy="cart-page-generate-quote"
                  onClick={async () => {
                    if (loadingCotizacion || generatingQuote) return;
                    setGeneratingQuote(true);
                    try {
                      const fullCart = hasToken
                        ? await refreshCartFromServer({ force: true })
                        : (dataCart ?? items);
                      await handleGenerateCotizacion(
                        fullCart.length ? fullCart : items,
                      );
                    } finally {
                      setGeneratingQuote(false);
                    }
                  }}
                >
                  <LoadingButtonContent
                    loading={loadingCotizacion || generatingQuote}
                  >
                    Generar Cotización
                  </LoadingButtonContent>
                </button>

                <button
                  type="button"
                  className={styles.cta}
                  disabled={goingToCheckout}
                  onClick={async () => {
                    if (goingToCheckout) return;
                    setGoingToCheckout(true);
                    try {
                      const fullCart = hasToken
                        ? await refreshCartFromServer({ force: true })
                        : (dataCart ?? items);
                      enterCartCheckout(fullCart.length ? fullCart : items);
                      onRouterLink("/confirma-productos");
                    } catch {
                      cancelRouteLoader();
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
            </div>
            <div
              ref={bottomSentinelRef}
              className={styles.stickySentinel}
              aria-hidden
            />
          </>
        )}
      </div>
    </section>
  );
};

export default Ordenes;
