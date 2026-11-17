"use client";

import {
  MdAccessTime,
  MdArrowDropDown,
  MdAutorenew,
  MdShoppingCart,
  MdFilterList,
  MdClose,
} from "react-icons/md";
import { LayoutGrid, Rows, Trash2, X } from "lucide-react";
import FilterSearchField from "../components/filterSearchClear/FilterSearchClear";
import { ShareActionButton } from "../components/productActionButtons/ProductActionButtons";
import { getShareProductUrl } from "../lib/getSiteUrl";
import EmptyState from "../components/emptyState/EmptyState";
import { ChangeEvent, useEffect, useState, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import useFavorites from "../services/useFavorites";
import useConfirmRemoveFavorite from "../hooks/useConfirmRemoveFavorite";
import useFavoritesPagedList, {
  FAVORITES_PAGE_SIZE,
} from "../hooks/useFavoritesPagedList";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import useProveedores from "../services/proveedores/useProveedores";
import ProductI from "../interfaces/products/product.interface";
import { FavoritesI } from "../interfaces/favorites/favorites.interface";
import BranchStockTooltip from "../components/branchStockTooltip/BranchStockTooltip";
import { getFilteredBranchStocks, DICOTECH_PROVIDER_ID, TECHSMART_PROVIDER_ID } from "../utils/branchDisplay";
import {
  needsBranchSelector,
  openBranchSelectorModal,
} from "../utils/branchSelectorModal";
import { isProductPurchaseDisabled } from "../utils/productPurchaseAvailability";
import ProductImageCarousel from "../components/productImageCarousel/ProductImageCarousel";
import ProductRatingSummary from "../components/productRatingSummary/ProductRatingSummary";
import { openActionErrorModal } from "../utils/actionErrorModal";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import styles from "../result-search-category/result-search-category.module.css";
import favStyles from "./favorites.module.css";
import BodyPortal from "../components/bodyPortal/BodyPortal";
import { useBodyClass } from "../hooks/useBodyClass";
import PaginationComponent from "../components/pagination/PaginationComponent";
import { buildPathWithSearchParams } from "../utils/urlQuery";
import {
  LIST_RESULTS_HEADER_ID,
  requestAppScrollTop,
} from "../utils/scrollUtils";
import { useScrollOnPaginationChange } from "../components/pagination/useScrollOnPaginationChange";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";
import { useListQuerySession } from "../hooks/useListQuerySession";

const getProductImages = (favorite: FavoritesI) => {
  const fromProduct = (favorite.products as any)?.image_url;
  if (Array.isArray(fromProduct) && fromProduct.length > 0) return fromProduct;
  if (Array.isArray(favorite.image_url) && favorite.image_url.length > 0) {
    return favorite.image_url;
  }
  return [];
};

const parseCaracteristicas = (caracteristicas: unknown) => {
  if (!caracteristicas) return null;
  try {
    const parsed =
      typeof caracteristicas === "string"
        ? JSON.parse(caracteristicas)
        : caracteristicas;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
};

const Favorites = () => {
  useListQuerySession();
  const { isAuthenticated } = useAuthGuard();
  const router = useRouter();
  const pathname = usePathname();
  const {
    handleAddFavoriteCart,
    handleSelectOrden,
    handleRemoveFavorite,
    loadingAddId,
    loadingRemoveId,

  } = useFavorites();
  const { confirmRemoveFavorite } = useConfirmRemoveFavorite();
  const { setDataModal, totalFavorites, hasToken } = useTheContext();
  const { formatCurrency, onRouterLink, handleShare } = useService();
  const { requestGetProveedor } = useProveedores();

  const [viewMode, setViewMode] = useState<"rectangular" | "square">("square");
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [localFetchingStockId, setLocalFetchingStockId] = useState<string | null>(null);
  const [sortValue, setSortValue] = useState("date");
  const [isReady, setIsReady] = useState(false);
  const [page, setPage] = useState(1);
  const prevFilterKeyRef = useRef<string | null>(null);
  const filtersHydratedRef = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchText.trim()), 300);
    return () => clearTimeout(t);
  }, [searchText]);

  // Reset de página solo cuando cambia filtro (no al hidratar URL).
  useEffect(() => {
    if (!isReady) return;
    const key = `${debouncedSearch}::${sortValue}`;
    if (prevFilterKeyRef.current == null) {
      prevFilterKeyRef.current = key;
      return;
    }
    if (prevFilterKeyRef.current === key) return;
    prevFilterKeyRef.current = key;
    setPage(1);
  }, [debouncedSearch, sortValue, isReady]);

  const {
    items: paginatedFavorites,
    totalPages,
    totalItems,
    loading: loadingFavorites,
    ready: listReady,
    listError,
    refreshPage,
    removeItemLocally,
  } = useFavoritesPagedList({
    enabled: Boolean(hasToken) && isReady,
    page,
    search: debouncedSearch,
    sort: sortValue,
    pageSize: FAVORITES_PAGE_SIZE,
  });

  // Si la página actual queda fuera de rango (filtros / borrado), corrige.
  useEffect(() => {
    if (!listReady || loadingFavorites) return;
    if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
      return;
    }
    if (totalItems === 0) return;
    if (page > 1 && paginatedFavorites.length === 0) {
      setPage((p) => Math.max(1, p - 1));
    }
  }, [
    listReady,
    loadingFavorites,
    page,
    paginatedFavorites.length,
    totalItems,
    totalPages,
  ]);

  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useBodyClass("filter-drawer-open", sidebarOpen);
  useBodyClass("sort-sheet-open", sortMenuOpen);

  /** Borrador del drawer móvil/tablet: se confirma con Mostrar resultados. */
  const [filterDraft, setFilterDraft] = useState<{ searchText: string } | null>(
    null,
  );
  const deferFilters = filterDraft !== null;
  const [applyingFilters, setApplyingFilters] = useState(false);
  const applyingFiltersTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const pulseApplyingFilters = () => {
    setApplyingFilters(true);
    if (applyingFiltersTimerRef.current) {
      clearTimeout(applyingFiltersTimerRef.current);
    }
    applyingFiltersTimerRef.current = setTimeout(() => {
      setApplyingFilters(false);
      applyingFiltersTimerRef.current = null;
    }, 400);
  };

  const openFilterSidebar = () => {
    setFilterDraft({ searchText });
    setSidebarOpen(true);
  };

  const closeFilterSidebar = () => {
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const applyFilterSidebar = () => {
    if (filterDraft) {
      setSearchText(filterDraft.searchText);
      setDebouncedSearch(filterDraft.searchText.trim());
      setPage(1);
    }
    setFilterDraft(null);
    setSidebarOpen(false);
    pulseApplyingFilters();
  };

  const isRestoringRef = useRef(true);

  useEffect(() => {
    return () => {
      if (applyingFiltersTimerRef.current) {
        clearTimeout(applyingFiltersTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMode = localStorage.getItem("favoritesViewMode");
      if (savedMode === "square" || savedMode === "rectangular") {
        setViewMode(savedMode);
      }

      const params = new URLSearchParams(window.location.search);
      const searchParam = params.get("search");
      if (searchParam) setSearchText(clampSearchQuery(searchParam));

      const pageParam = params.get("page");
      if (pageParam) setPage(parseInt(pageParam, 10));

      const sortParam = params.get("sort");
      if (sortParam) {
        setSortValue(sortParam);
      }
    }
    setIsReady(true);
  }, []);

  useScrollOnPaginationChange(page, {
    enabled: isReady,
    suppress: isRestoringRef.current,
  });

  useEffect(() => {
    if (!isReady || isRestoringRef.current) return;
    const params = new URLSearchParams(window.location.search);

    if (debouncedSearch) params.set("search", debouncedSearch);
    else params.delete("search");

    if (sortValue !== "date") params.set("sort", sortValue);
    else params.delete("sort");

    if (page > 1) params.set("page", String(page));
    else params.delete("page");

    router.replace(buildPathWithSearchParams(pathname, params), {
      scroll: false,
    });
  }, [debouncedSearch, sortValue, page, isReady, pathname, router]);

  useEffect(() => {
    if (!isReady || isRestoringRef.current) return;
    // Primer hydrate tras F5/navegación: no pisar useScrollRestoration.
    if (!filtersHydratedRef.current) {
      filtersHydratedRef.current = true;
      return;
    }
    requestAppScrollTop(0, { reason: "filter" });
  }, [debouncedSearch, sortValue, isReady]);

  useEffect(() => {
    if (!isReady) return;
    
    const timeoutId = setTimeout(() => {
      isRestoringRef.current = false;
    }, 100);
    return () => clearTimeout(timeoutId);
  }, [page, searchText, sortValue, isReady]);

  const clearFilters = () => {
    // Reset aplica de inmediato.
    setSearchText("");
    setDebouncedSearch("");
    setSortValue("date");
    setPage(1);
    setFilterDraft(null);
    setSidebarOpen(false);
    pulseApplyingFilters();
  };

  const hasActiveFilters =
    Boolean(searchText.trim()) || sortValue !== "date";
  const draftHasFilters =
    deferFilters && Boolean(filterDraft.searchText.trim());

  const handleSortChange = (event: ChangeEvent<HTMLSelectElement> | string) => {
    const val = typeof event === "string" ? event : event.target.value;
    setSortValue(val);
    setSortMenuOpen(false);
  };

  const ensureFavoriteProductStock = async (
    favorite: FavoritesI,
  ): Promise<ProductI | null> => {
    let product: any = favorite.products;
    if (!product) return null;

    if (isProductPurchaseDisabled(product)) {
      return null;
    }

    if (Number(product.providerId) != 1) {
      if (!product.product_stock || product.product_stock.length === 0) {
        setLocalFetchingStockId(product.idProduct);
        try {
          const resp = await requestGetProveedor(
            `/getProduct/${product.idProduct}`,
          );
          if (resp.status === 200 && resp.data?.data?.data) {
            const data = resp.data.data.data;
            product = {
              ...product,
              product_stock: data.product_stock,
              ...(data.stock != null ? { stock: Number(data.stock) } : {}),
              ...(data.active != null ? { active: Number(data.active) } : {}),
            };
          } else {
            openActionErrorModal(setDataModal, {
              title: "No se pudo cargar el stock",
              message:
                "No pudimos consultar la disponibilidad del producto. Intenta de nuevo.",
            });
            setLocalFetchingStockId(null);
            return null;
          }
        } catch {
          openActionErrorModal(setDataModal, {
            title: "No se pudo cargar el stock",
            message:
              "Ocurrió un problema al consultar el inventario. Revisa tu conexión e intenta de nuevo.",
          });
          setLocalFetchingStockId(null);
          return null;
        }
        setLocalFetchingStockId(null);
      }

      if (isProductPurchaseDisabled(product)) {
        return null;
      }
    }

    return product;
  };

  const handleAddToCart = async (favorite: FavoritesI) => {
    const product = await ensureFavoriteProductStock(favorite);
    if (!product) return;

    if (Number(product.providerId) != 1 && needsBranchSelector(product)) {
      openBranchSelectorModal(setDataModal, hasToken, product);
      return;
    }

    handleAddFavoriteCart({ ...favorite, products: product });
  };

  const handleComprarAhora = async (favorite: FavoritesI) => {
    const product = await ensureFavoriteProductStock(favorite);
    if (!product) return;

    openBranchSelectorModal(setDataModal, hasToken, product, {
      comprarAhora: true,
    });
  };

  const requestRemoveFavorite = (favorite: FavoritesI) => {
    confirmRemoveFavorite({
      favorite,
      onConfirmRemove: async (fav) => {
        await handleRemoveFavorite(fav);
        removeItemLocally(Number(fav.productId));
        await refreshPage();
      },
    });
  };

  if (isAuthenticated === null) {
    return (
      <section className={styles.section}>
        <div className={styles.mainContent}>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "0.5rem",
              padding: "3rem",
              color: "var(--app-text-muted)",
            }}
          >
            <MdAutorenew size={28} className="the-spinner" />
            <span>Verificando sesión...</span>
          </div>
        </div>
      </section>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className={styles.section}>
        <div className={styles.mainContent}>
          <AccountAuthRequired />
        </div>
      </section>
    );
  }

  const renderDeleteHeaderBtn = (favorite: FavoritesI) => (
    <button
      type="button"
      className={favStyles.deleteHeaderBtn}
      disabled={loadingRemoveId === String(favorite.productId)}
      onClick={() => requestRemoveFavorite(favorite)}
      aria-label="Eliminar de favoritos"
      title="Eliminar"
    >
      {loadingRemoveId === String(favorite.productId) ? (
        <MdAutorenew size={18} className="the-spinner" />
      ) : (
        <Trash2 size={16} strokeWidth={2} />
      )}
    </button>
  );

  const renderShareHeaderBtn = (favorite: FavoritesI) => {
    const product = favorite.products;
    if (!product) return null;
    return (
      <ShareActionButton
        size="sm"
        onClick={() => handleShare(getShareProductUrl(product.idProduct))}
      />
    );
  };

  const renderRatingBlock = (product: ProductI) => {
    const reviews = product.reviews ?? [];
    const promedioRating =
      reviews.length > 0
        ? reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) /
          reviews.length
        : 0;

    return (
      <ProductRatingSummary
        averageRating={promedioRating}
        reviews={reviews}
        productId={product.idProduct}
      />
    );
  };

  const renderCaracteristicas = (product: ProductI) => {
    const caracs = parseCaracteristicas(product.caracteristicas);
    if (!caracs) {
      return <span>Sin características disponibles</span>;
    }

    return (
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {caracs.slice(0, 6).map((carac: any, index: number) => (
          <li key={index} style={{ fontSize: 13, marginTop: 4 }}>
            <span style={{ fontWeight: "bold" }}>{carac.prop}: </span>
            <span style={{ fontStyle: "italic", wordBreak: "break-word" }}>
              {carac.value && carac.value.length > 70
                ? `${carac.value.slice(0, 70)}...`
                : carac.value || "—"}
            </span>
          </li>
        ))}
      </ul>
    );
  };

  const renderStock = (product: ProductI, compact = false) => {
    const providerId = Number(product.providerId);
    const branchStocks = getFilteredBranchStocks(product);
    const stock =
      (providerId === TECHSMART_PROVIDER_ID ||
        providerId === DICOTECH_PROVIDER_ID) &&
      branchStocks.length > 0
        ? branchStocks.reduce((sum, branch) => sum + Number(branch.stock), 0)
        : (product.stock ?? 0);
    const inactive =
      product.active != null && Number(product.active) === 0;
    const displayStock = inactive ? 0 : stock;
    return (
      <div className={compact ? styles.squareStockRow : styles.stockRow}>
        <span
          className={`${styles.stockDot} ${displayStock === undefined
            ? styles.stockDotOut
            : displayStock > 10
              ? styles.stockDotHigh
              : displayStock > 0
                ? styles.stockDotLow
                : styles.stockDotOut
            }`}
        />
        <BranchStockTooltip product={product}>
          <span className={compact ? styles.squareStockText : styles.stockText}>
            {inactive
              ? "No disponible"
              : displayStock === 0
                ? "Sin stock"
                : displayStock < 10
                  ? compact
                    ? `¡Solo ${displayStock} pzas!`
                    : `¡Solo quedan ${displayStock} pzas!`
                  : compact
                    ? `${displayStock} pzas.`
                    : `Disponibles: ${displayStock} pzas.`}
          </span>
        </BranchStockTooltip>
      </div>
    );
  };

  const renderSquareCard = (favorite: FavoritesI) => {
    const product = favorite.products;
    if (!product) return null;

    const reviews = product.reviews ?? [];
    const promedioRating =
      reviews.length > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
        : 0;
    const images = getProductImages(favorite);

    return (
      <div key={favorite.idFavorite} className={styles.productSquareCard}>
        <div className={styles.squareMedia}>
          <div className={styles.squareCardHeader} style={{ display: "flex", gap: "8px" }}>
            {renderShareHeaderBtn(favorite)}
            {renderDeleteHeaderBtn(favorite)}
          </div>
          <div className={styles.squareCarouselWrapper}>
            <ProductImageCarousel
              images={images}
              imageClassName={styles.squareProductImg}
              slideClassName={styles.squareCarouselSlide}
              imageSizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 20vw"
              imageTransform="tr=w-400,q-70,f-auto"
              onNavigate={() => onRouterLink(`/detailsProduct/${product.idProduct}`)}
            />
          </div>
        </div>

        <div className={styles.squareCardBody}>
          <a
            role="button"
            onClick={() => onRouterLink(`/detailsProduct/${product.idProduct}`)}
            className={styles.squareProductName}
            title={product.name}
          >
            {product.name}
          </a>

          <div className={styles.squareSkuRating}>
            <span className={styles.squareSku}>SKU: {product.sku}</span>
            <div className={styles.squareRatingRow}>
              <ProductRatingSummary
                averageRating={promedioRating}
                reviews={reviews}
                productId={product.idProduct}
                compact
              />
            </div>
          </div>

          <div className={styles.squarePriceStockRow}>
            <span className={styles.squarePrice}>
              {formatCurrency(Number(product.price))}
            </span>
            {renderStock(product, true)}
          </div>

          <div className={styles.squareActions}>
            <button
              type="button"
              disabled={
                loadingAddId == product.idProduct ||
                localFetchingStockId == product.idProduct ||
                isProductPurchaseDisabled(product)
              }
              className={styles.squareAddToCartBtn}
              onClick={() => handleAddToCart(favorite)}
            >
              {loadingAddId == product.idProduct ||
              localFetchingStockId == product.idProduct ? (
                <MdAutorenew size={16} className="m-auto the-spinner" />
              ) : isProductPurchaseDisabled(product) ? (
                "No disponible"
              ) : (
                <>
                  Agregar
                  <MdShoppingCart size={14} color="currentColor" />
                </>
              )}
            </button>

            <button
              type="button"
              className={styles.squareBuyNowBtn}
              disabled={
                localFetchingStockId == product.idProduct ||
                isProductPurchaseDisabled(product)
              }
              onClick={() => handleComprarAhora(favorite)}
            >
              {isProductPurchaseDisabled(product)
                ? "No disponible"
                : "Comprar Ahora"}
            </button>
          </div>

          <button
            type="button"
            className={favStyles.squareRemoveBtn}
            style={{ marginTop: 6 }}
            disabled={loadingRemoveId === String(favorite.productId)}
            onClick={() => requestRemoveFavorite(favorite)}
          >
            {loadingRemoveId === String(favorite.productId) ? (
              <MdAutorenew size={16} className="m-auto the-spinner" />
            ) : (
              "Eliminar"
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderListCard = (favorite: FavoritesI) => {
    const product = favorite.products;
    if (!product) return null;

    const images = getProductImages(favorite);

    return (
      <div key={favorite.idFavorite} className={styles.productCard}>
        <div className={`flex justify-end ${styles.productCardActions}`} style={{ gap: "8px" }}>
          {renderShareHeaderBtn(favorite)}
          {renderDeleteHeaderBtn(favorite)}
        </div>

        <div className={styles.productRow}>
          <div className={styles.productInfo}>
            <div className={styles.itemComponent}>
              <a
                role="button"
                onClick={() => onRouterLink(`/detailsProduct/${product.idProduct}`)}
                className={styles.productName}
              >
                {product.name}
              </a>

              <div className={styles.skuRatingGrid}>
                <div className={styles.skuMeta}>
                  <span className={styles.skuText}>SKU: {product.sku}</span>
                  {product.upc ? (
                    <span className={styles.upcText}>
                      UPC:
                      <span className={styles.upcValue}>{product.upc}</span>
                    </span>
                  ) : null}
                </div>
                {renderRatingBlock(product)}
              </div>

              <div className={styles.detailGrid}>
                <div>{renderCaracteristicas(product)}</div>

                <div className={styles.priceBlock}>
                  <span className={styles.priceValue}>
                    {formatCurrency(Number(product.price))}
                  </span>
                  {renderStock(product)}
                </div>

                <div className={styles.addToCartWrapper}>
                  <button
                    type="button"
                    disabled={
                      loadingAddId == product.idProduct ||
                      localFetchingStockId == product.idProduct ||
                      isProductPurchaseDisabled(product)
                    }
                    className={styles.addToCartBtn}
                    onClick={() => handleAddToCart(favorite)}
                  >
                    {loadingAddId == product.idProduct ||
                    localFetchingStockId == product.idProduct ? (
                      <MdAutorenew size={20} className="m-auto the-spinner" />
                    ) : isProductPurchaseDisabled(product) ? (
                      "No disponible"
                    ) : (
                      <>
                        Agregar al carrito
                        <MdShoppingCart size={20} color="currentColor" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className={styles.buyNowBtn}
                    disabled={
                      localFetchingStockId == product.idProduct ||
                      isProductPurchaseDisabled(product)
                    }
                    onClick={() => handleComprarAhora(favorite)}
                  >
                    {isProductPurchaseDisabled(product)
                      ? "No disponible"
                      : "Comprar Ahora"}
                  </button>

                  <button
                    type="button"
                    className={`${favStyles.removeBtn} ${favStyles.listRemoveBtn}`}
                    disabled={loadingRemoveId === String(favorite.productId)}
                    onClick={() => requestRemoveFavorite(favorite)}
                  >
                    {loadingRemoveId === String(favorite.productId) ? (
                      <MdAutorenew size={20} className="m-auto the-spinner" />
                    ) : (
                      "Eliminar"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.carouselWrapper}>
            <ProductImageCarousel
              images={images}
              imageClassName={styles.listProductImg}
              slideClassName={styles.carouselSlide}
              imageSizes="(max-width: 768px) 80vw, (max-width: 1200px) 40vw, 200px"
              imageTransform="tr=w-600,q-70,f-auto"
              onNavigate={() => onRouterLink(`/detailsProduct/${product.idProduct}`)}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className={styles.section}>
      <div className={styles.mainContent}>
        <h3 id={LIST_RESULTS_HEADER_ID} className={styles.categoryTitle}>
          Mis Favoritos
        </h3>

        {!isReady ? (
          <div className={favStyles.hydrationPlaceholder} aria-hidden="true" />
        ) : totalItems > 0 ||
          totalFavorites > 0 ||
          Boolean(searchText) ||
          loadingFavorites ||
          !listReady ? (
          <>
            {/* --- INICIO DE BARRA MÓVIL Y OVERLAYS --- */}
            <div className={styles.mobileBottomBar}>
              <button
                className={styles.mobileBottomBtn}
                onClick={() => setSortMenuOpen(true)}
              >
                <MdArrowDropDown size={24} />
                <span>Ordenar</span>
              </button>
              <div className={styles.mobileBottomDivider} />
              <button
                type="button"
                className={`${styles.mobileBottomBtn}${searchText.trim() ? ` ${styles.mobileBottomBtnHasFilters}` : ""}`}
                onClick={openFilterSidebar}
                aria-label={
                  searchText.trim()
                    ? "Filtrar (filtros activos)"
                    : "Filtrar"
                }
              >
                <MdFilterList size={24} />
                <span>Filtrar</span>
                {searchText.trim() ? (
                  <span className={styles.filterActiveDot} aria-hidden />
                ) : null}
              </button>
            </div>

            {/* Menús móvil: portal a body para no quedar detrás del navbar */}
            <BodyPortal>
              {sortMenuOpen ? (
                <>
                  <div
                    className={styles.mobileSortOverlay}
                    onClick={() => setSortMenuOpen(false)}
                  />
                  <div
                    className={`${styles.mobileSortMenu} ${styles.menuOpen}`}
                    role="dialog"
                    aria-label="Ordenar por"
                  >
                    <div className={styles.mobileSortMenuHeader}>
                      <h4>Ordenar por</h4>
                      <button
                        type="button"
                        className={styles.mobileSortMenuClose}
                        onClick={() => setSortMenuOpen(false)}
                      >
                        <MdClose size={24} />
                      </button>
                    </div>
                    <div className={styles.mobileSortOptions}>
                      {[
                        { value: "date", label: "Fecha" },
                        { value: "a_z", label: "Nombre A-Z" },
                        { value: "z_a", label: "Nombre Z-A" },
                        { value: "menor_precio", label: "Menor precio" },
                        { value: "mayor_precio", label: "Mayor precio" },
                      ].map((opt) => (
                        <li key={opt.value} style={{ listStyle: "none" }}>
                          <button
                            type="button"
                            className={`${styles.mobileSortMenuOption} ${sortValue === opt.value ? styles.mobileSortMenuOptionActive : ""}`}
                            onClick={() => handleSortChange(opt.value)}
                          >
                            {opt.label}
                          </button>
                        </li>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}

              {sidebarOpen ? (
                <div
                  className={`${styles.sidebarOverlay} ${styles.overlayOpen}`}
                  onClick={closeFilterSidebar}
                />
              ) : null}
              <aside
                className={`${styles.sidebar} ${styles.mobileOnlySidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
              >
                <div className={styles.sidebarMobileOnlyContent}>
                  <div className={styles.sidebarMobileHeader}>
                    <h4 className={styles.sidebarMobileTitle}>Filtrar</h4>
                    <button
                      type="button"
                      className={styles.sidebarMobileCloseBtn}
                      onClick={closeFilterSidebar}
                      aria-label="Cerrar filtros"
                    >
                      <X size={18} strokeWidth={2.25} />
                    </button>
                  </div>

                  <div style={{ padding: "16px" }}>
                    <span className={styles.sidebarTitle}>Buscar en favoritos</span>
                    <FilterSearchField
                      value={deferFilters ? filterDraft.searchText : searchText}
                      onClear={() => {
                        if (deferFilters) {
                          setFilterDraft((d) =>
                            d ? { ...d, searchText: "" } : d,
                          );
                        } else {
                          setSearchText("");
                          setPage(1);
                        }
                      }}
                      className="mt-2"
                    >
                    <input
                      type="text"
                      placeholder="Buscar producto..."
                      className={styles.searchInput}
                      maxLength={SEARCH_QUERY_MAX_LENGTH}
                      value={
                        deferFilters ? filterDraft.searchText : searchText
                      }
                      onChange={(event) => {
                        const value = clampSearchQuery(event.currentTarget.value);
                        if (deferFilters) {
                          setFilterDraft((d) =>
                            d ? { ...d, searchText: value } : d,
                          );
                        } else {
                          setSearchText(value);
                          setPage(1);
                        }
                      }}
                      style={{ width: "100%" }}
                    />
                    </FilterSearchField>

                    <button
                      type="button"
                      style={{
                        width: "100%",
                        padding: "12px",
                        background: "var(--app-brand)",
                        color: "white",
                        borderRadius: "8px",
                        marginTop: "24px",
                        fontWeight: "bold",
                      }}
                      onClick={applyFilterSidebar}
                      disabled={applyingFilters}
                    >
                      {applyingFilters
                        ? "Aplicando..."
                        : "Mostrar resultados"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        !(deferFilters ? draftHasFilters : hasActiveFilters)
                      }
                      style={{
                        width: "100%",
                        padding: "12px",
                        background: "transparent",
                        color:
                          (deferFilters ? draftHasFilters : hasActiveFilters)
                            ? "var(--app-brand)"
                            : "#999",
                        border: "1px solid #ddd",
                        borderRadius: "8px",
                        marginTop: "12px",
                        fontWeight: "bold",
                        cursor:
                          (deferFilters ? draftHasFilters : hasActiveFilters)
                            ? "pointer"
                            : "not-allowed",
                      }}
                      onClick={clearFilters}
                    >
                      Limpiar filtros
                    </button>
                  </div>
                </div>
              </aside>
            </BodyPortal>
            {/* --- FIN DE BARRA MÓVIL Y OVERLAYS --- */}

            <div className={`${styles.searchBar} hidden md:flex`}>
              <FilterSearchField
                value={searchText}
                onClear={() => {
                  setSearchText("");
                  setPage(1);
                }}
              >
              <input
                type="text"
                placeholder="Buscar..."
                className={styles.searchInput}
                maxLength={SEARCH_QUERY_MAX_LENGTH}
                value={searchText}
                onChange={(event) => {
                  setSearchText(clampSearchQuery(event.currentTarget.value));
                  setPage(1);
                }}
              />
              </FilterSearchField>

              <div className={styles.searchActions}>
                <button
                  type="button"
                  className={styles.resetFiltersBtn}
                  disabled={!hasActiveFilters}
                  onClick={clearFilters}
                >
                  <X size={14} strokeWidth={2.5} aria-hidden />
                  Limpiar
                </button>
                <div className={styles.viewModeToggle}>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${viewMode === "square" ? styles.toggleBtnActive : ""}`}
                    onClick={() => {
                      setViewMode("square");
                      localStorage.setItem("favoritesViewMode", "square");
                    }}
                    aria-label="Vista cuadrícula"
                  >
                    <LayoutGrid size={15} strokeWidth={2.25} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${viewMode === "rectangular" ? styles.toggleBtnActive : ""}`}
                    onClick={() => {
                      setViewMode("rectangular");
                      localStorage.setItem("favoritesViewMode", "rectangular");
                    }}
                    aria-label="Vista lista"
                  >
                    <Rows size={15} strokeWidth={2.25} />
                  </button>
                </div>

                <div className={styles.sortWrapper}>
                  <span className={styles.sortLabel}>Ordenar por:</span>
                  <select
                    className={`form-select ${styles.sortSelect}`}
                    value={sortValue}
                    onChange={handleSortChange}
                  >
                    <option value="date">Fecha</option>
                    <option value="z_a">Nombre Z-A</option>
                    <option value="a_z">Nombre A-Z</option>
                    <option value="mayor_precio">Mayor precio</option>
                    <option value="menor_precio">Menor precio</option>
                  </select>
                </div>
              </div>
            </div>

            <hr />

            {loadingFavorites || applyingFilters ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "3rem" }}>
                <MdAutorenew size={40} className="the-spinner" />
              </div>
            ) : listError ? (
              <div
                style={{ display: "grid", gap: 12, justifyContent: "center", padding: "2rem" }}
                data-cy="favorites-list-error"
              >
                <EmptyState
                  title="No se pudieron cargar favoritos"
                  description={listError}
                  icon="favorites"
                />
                <button
                  type="button"
                  className="bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] px-4 py-2 rounded mx-auto"
                  data-cy="favorites-list-retry"
                  onClick={() => void refreshPage()}
                >
                  Reintentar
                </button>
              </div>
            ) : totalItems > 0 ? (
              <>
                {totalPages > 1 && (
                  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
                    <PaginationComponent
                      count={totalPages}
                      page={page}
                      onChange={(_, value) => setPage(value)}
                    />
                  </div>
                )}

                {viewMode === "square" ? (
                  <div className={styles.productsGrid}>
                    {paginatedFavorites.map(renderSquareCard)}
                  </div>
                ) : (
                  <div className={styles.productsList}>
                    {paginatedFavorites.map(renderListCard)}
                  </div>
                )}

                {totalPages > 1 && (
                  <div style={{ marginTop: "2rem", display: "flex", justifyContent: "flex-end" }}>
                    <PaginationComponent
                      count={totalPages}
                      page={page}
                      onChange={(_, value) => setPage(value)}
                    />
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                title="Sin resultados"
                description="No se encontraron favoritos con ese criterio de búsqueda."
                icon="search"
              />
            )}
          </>
        ) : (
          <EmptyState
            title="Sin favoritos"
            description="Guarda productos que te interesen para verlos aquí."
            icon="favorites"
          />
        )}
      </div>
    </section>
  );
};

export default Favorites;
