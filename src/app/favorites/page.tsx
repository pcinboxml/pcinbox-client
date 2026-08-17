"use client";

import {
  MdAccessTime,
  MdArrowDropDown,
  MdAutorenew,
  MdShoppingCart,
  MdStar,
  MdFilterList,
  MdClose,
} from "react-icons/md";
import { LayoutGrid, Rows, Trash2, X } from "lucide-react";
import { ShareActionButton } from "../components/productActionButtons/ProductActionButtons";
import { getShareProductUrl } from "../lib/getSiteUrl";
import { Alert, Box, Rating, styled, Tooltip } from "@mui/material";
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
import BranchSelector from "../components/branchSelector/BranchSelector";
import BranchStockTooltip from "../components/branchStockTooltip/BranchStockTooltip";
import ProductImageCarousel from "../components/productImageCarousel/ProductImageCarousel";
import styles from "../result-search-category/result-search-category.module.css";
import favStyles from "./favorites.module.css";
import PaginationComponent from "../components/pagination/PaginationComponent";
import { buildPathWithSearchParams } from "../utils/urlQuery";
import { requestAppScrollTop } from "../utils/scrollUtils";
import useAuthGuard from "../hooks/useAuthGuard";

const StyledTooltip = styled(({ className, ...props }: any) => (
  <Tooltip {...props} arrow classes={{ popper: className }} />
))(() => ({
  [`& .MuiTooltip-tooltip`]: {
    backgroundColor: "#fff",
    color: "#000",
    borderRadius: 8,
    boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
    padding: 12,
    minWidth: 300,
    maxWidth: 400,
  },
  [`& .MuiTooltip-arrow`]: {
    color: "#fff",
  },
}));

const ratingProgress = [
  { id: 1, rating: 5 },
  { id: 2, rating: 4 },
  { id: 3, rating: 3 },
  { id: 4, rating: 2 },
  { id: 5, rating: 1 },
];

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

const calcPorcentaje = (
  reviews: ProductI["reviews"],
  progressRating: { rating: number },
) => {
  const list = reviews ?? [];
  const ratingCount = list.filter((r) => r.rating === progressRating.rating).length;
  const percentage = list.length > 0 ? (ratingCount / list.length) * 100 : 0;
  return { percentage, rating: progressRating.rating };
};

const Favorites = () => {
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

  const isRestoringRef = useRef(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMode = localStorage.getItem("favoritesViewMode");
      if (savedMode === "square" || savedMode === "rectangular") {
        setViewMode(savedMode);
      }

      const params = new URLSearchParams(window.location.search);
      const searchParam = params.get("search");
      if (searchParam) setSearchText(searchParam);

      const pageParam = params.get("page");
      if (pageParam) setPage(parseInt(pageParam, 10));

      const sortParam = params.get("sort");
      if (sortParam) {
        setSortValue(sortParam);
      }
    }
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady || isRestoringRef.current) return;
    const params = new URLSearchParams(window.location.search);

    if (searchText) params.set("search", searchText);
    else params.delete("search");

    if (sortValue !== "date") params.set("sort", sortValue);
    else params.delete("sort");

    if (page > 1) params.set("page", String(page));
    else params.delete("page");

    router.replace(buildPathWithSearchParams(pathname, params), {
      scroll: false,
    });
  }, [searchText, sortValue, page, isReady, pathname, router]);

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

  const handleSortChange = (event: ChangeEvent<HTMLSelectElement> | string) => {
    const val = typeof event === "string" ? event : event.target.value;
    setSortValue(val);
    setSortMenuOpen(false);
  };

  const handleAddToCart = async (favorite: FavoritesI) => {
    let product: any = favorite.products;
    if (!product) return;

    if (Number(product.providerId) != 1) {
      if (!product.product_stock || product.product_stock.length === 0) {
        setLocalFetchingStockId(product.idProduct);
        try {
          const resp = await requestGetProveedor(`/getProduct/${product.idProduct}`);
          if (resp.status === 200 && resp.data?.data?.data) {
            product = { ...product, product_stock: resp.data.data.data.product_stock };
          }
        } catch (err) {
          console.error("Failed to fetch product stock", err);
        }
        setLocalFetchingStockId(null);
      }

      if (
        (product.isPC == 0 || product.isPc == 0) &&
        (product.product_stock?.length ?? 0) > 0
      ) {
        setDataModal({
          isOpen: true,
          message: (
            <div className={favStyles.branchSelectorWrapper}>
              <BranchSelector productSelected={product} />
            </div>
          ),
          title: "",
          type: "success",
          showActions: false,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        return;
      }
    }

    handleAddFavoriteCart({ ...favorite, products: product });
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

  if (isAuthenticated !== true) {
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
              color: "#666",
            }}
          >
            <MdAutorenew size={28} className="the-spinner" />
            <span>Verificando sesión...</span>
          </div>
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
        ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
        : 0;

    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Rating
          max={5}
          readOnly
          value={promedioRating}
          size="medium"
          sx={{ color: "#BB3D4B" }}
        />
        <div style={{ display: "flex", alignItems: "center" }}>
          <StyledTooltip
            title={
              <div style={{ width: "100%" }}>
                <Box>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <Rating
                      value={promedioRating}
                      readOnly
                      size="medium"
                      precision={0.5}
                      sx={{ color: "#BB3D4B" }}
                    />
                    <span
                      style={{
                        color: "#666",
                        fontWeight: "bold",
                        fontSize: 18,
                        marginLeft: 8,
                      }}
                    >
                      {reviews.length.toLocaleString()} Opiniones
                    </span>
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <span style={{ color: "#808080", fontSize: 16 }}>
                      {promedioRating.toFixed(1)} estrellas
                    </span>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    {ratingProgress.map((progressRating) => (
                      <div
                        key={progressRating.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <div
                          style={{
                            width: 200,
                            height: 15,
                            borderRadius: 5,
                            background: "#E7E7E7",
                            position: "relative",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${calcPorcentaje(reviews, progressRating).percentage}%`,
                              height: 15,
                              background: "#BB3D4B",
                              borderRadius: 5,
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontSize: 15,
                            color: "#606060",
                            fontWeight: "bold",
                            margin: "0 8px",
                          }}
                        >
                          {calcPorcentaje(reviews, progressRating).rating}
                        </span>
                        <MdStar color="#ccc" size={20} />
                        <span style={{ color: "#ccc", fontSize: 13, marginLeft: 4 }}>
                          (
                          {reviews.filter((r) => r.rating === progressRating.rating).length}
                          )
                        </span>
                      </div>
                    ))}
                    <a
                      role="button"
                      onClick={() =>
                        onRouterLink(`/review?idProduct=${product.idProduct}`)
                      }
                      style={{
                        display: "block",
                        color: "#BB3D4B",
                        textAlign: "center",
                        fontSize: 17,
                        textDecoration: "none",
                        cursor: "pointer",
                      }}
                    >
                      Ver todas las ({reviews.length.toLocaleString()}) opiniones
                    </a>
                  </div>
                </Box>
              </div>
            }
          >
            <button
              type="button"
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                border: "1px solid #ccc",
                borderRadius: 2,
                width: 20,
                height: 20,
                marginLeft: 5,
                background: "transparent",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <MdArrowDropDown size={10} color="gray" />
            </button>
          </StyledTooltip>
          <span style={{ marginLeft: 5, whiteSpace: "nowrap" }}>
            {reviews.length.toLocaleString()} opiniones
          </span>
        </div>
      </div>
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
    const stock = product.stock ?? 0;
    return (
      <div className={compact ? styles.squareStockRow : styles.stockRow}>
        <span
          className={`${styles.stockDot} ${stock === undefined
            ? styles.stockDotOut
            : stock > 10
              ? styles.stockDotHigh
              : stock > 0
                ? styles.stockDotLow
                : styles.stockDotOut
            }`}
        />
        <BranchStockTooltip product={product}>
          <span className={compact ? styles.squareStockText : styles.stockText}>
            {stock === 0
              ? "Sin stock"
              : stock < 10
                ? compact
                  ? `¡Solo ${stock} pzas!`
                  : `¡Solo quedan ${stock} pzas!`
                : compact
                  ? `${stock} pzas.`
                  : `Disponibles: ${stock} pzas.`}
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
              <Rating
                max={5}
                readOnly
                value={promedioRating}
                size="small"
                sx={{ color: "#BB3D4B" }}
              />
              <span className={styles.squareReviewCount}>({reviews.length})</span>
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
                loadingAddId == product.idProduct || localFetchingStockId == product.idProduct || product.stock == 0
              }
              className={styles.squareAddToCartBtn}
              onClick={() => handleAddToCart(favorite)}
            >
              {loadingAddId == product.idProduct || localFetchingStockId == product.idProduct ? (
                <MdAutorenew size={16} className="m-auto the-spinner" />
              ) : product.stock == 0 ? (
                "No disponible"
              ) : (
                <>
                  Agregar
                  <MdShoppingCart size={14} color="white" />
                </>
              )}
            </button>

            <button
              type="button"
              className={favStyles.squareRemoveBtn}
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
      </div>
    );
  };

  const renderListCard = (favorite: FavoritesI) => {
    const product = favorite.products;
    if (!product) return null;

    const images = getProductImages(favorite);

    return (
      <div key={favorite.idFavorite} className={styles.productCard}>
        <div className="flex justify-end" style={{ marginLeft: "auto", gap: "8px" }}>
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
                <div>
                  {product.upc && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ color: "#808080" }}>SKU: {product.sku}</span>
                      <span style={{ fontWeight: "bold" }}>
                        UPC:
                        <span style={{ fontWeight: "normal", marginLeft: 4 }}>
                          {product.upc}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
                {renderRatingBlock(product)}
              </div>

              <div className={styles.detailGrid}>
                <div>{renderCaracteristicas(product)}</div>

                <div style={{ padding: "0 12px" }}>
                  <span style={{ fontSize: 20, fontWeight: "bold" }}>
                    {formatCurrency(Number(product.price))}
                  </span>
                  {renderStock(product)}
                </div>

                <div className={styles.addToCartWrapper}>
                  <button
                    type="button"
                    disabled={
                      loadingAddId == product.idProduct || localFetchingStockId == product.idProduct || product.stock == 0
                    }
                    className={`${styles.addToCartBtn} bg-[#BB3D4B] text-white px-4 py-2 rounded flex items-center gap-2`}
                    onClick={() => handleAddToCart(favorite)}
                  >
                    {loadingAddId == product.idProduct || localFetchingStockId == product.idProduct ? (
                      <MdAutorenew size={20} className="m-auto the-spinner" />
                    ) : product.stock == 0 ? (
                      "No disponible"
                    ) : (
                      <>
                        Agregar al carrito
                        <MdShoppingCart size={20} color="white" />
                      </>
                    )}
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
        <h3 className={styles.categoryTitle}>Mis Favoritos</h3>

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
                className={styles.mobileBottomBtn}
                onClick={() => setSidebarOpen(true)}
              >
                <MdFilterList size={24} />
                <span>Filtrar</span>
              </button>
            </div>

            {/* Menú inferior para Ordenar */}
            {sortMenuOpen && (
              <>
                <div
                  className={`${styles.sidebarOverlay} ${styles.overlayOpen}`}
                  onClick={() => setSortMenuOpen(false)}
                />
                <div className={`${styles.mobileSortMenu} ${styles.menuOpen}`}>
                  <div className={styles.mobileSortMenuHeader}>
                    <h4>Ordenar por</h4>
                    <button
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
                          className={`${styles.mobileSortMenuOption} ${sortValue === opt.value ? styles.mobileSortMenuOptionActive : ""}`}
                          onClick={() => {
                            handleSortChange(opt.value);
                            setSortMenuOpen(false);
                          }}
                        >
                          {opt.label}
                        </button>
                      </li>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Drawer lateral para Filtrar */}
            <div
              className={`${styles.sidebarOverlay} ${sidebarOpen ? styles.overlayOpen : ""}`}
              onClick={() => setSidebarOpen(false)}
            />
            <aside
              className={`${styles.sidebar} ${styles.mobileOnlySidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
            >
              <div className={styles.sidebarMobileOnlyContent}>
                <div className={styles.sidebarMobileHeader}>
                  <h4 className={styles.sidebarMobileTitle}>Filtrar</h4>
                  <button
                    type="button"
                    className={styles.sidebarMobileCloseBtn}
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Cerrar filtros"
                  >
                    <X size={18} strokeWidth={2.25} />
                  </button>
                </div>

                {/* Búsqueda en el sidebar */}
                <div style={{ padding: "16px" }}>
                  <span className={styles.sidebarTitle}>Buscar en favoritos</span>
                  <input
                    type="text"
                    placeholder="Buscar producto..."
                    className={styles.searchInput}
                    value={searchText}
                    onChange={(event) => {
                      setSearchText(event.currentTarget.value);
                      setPage(1);
                    }}
                    style={{ width: "100%", marginTop: 8 }}
                  />
                  
                  <button
                    type="button"
                    style={{
                      width: "100%",
                      padding: "12px",
                      background: "#BB3D4B",
                      color: "white",
                      borderRadius: "8px",
                      marginTop: "24px",
                      fontWeight: "bold",
                    }}
                    onClick={() => setSidebarOpen(false)}
                  >
                    Mostrar resultados
                  </button>
                </div>
              </div>
            </aside>
            {/* --- FIN DE BARRA MÓVIL Y OVERLAYS --- */}

            <div className={`${styles.searchBar} hidden md:flex`}>
              <input
                type="text"
                placeholder="Buscar..."
                className={styles.searchInput}
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.currentTarget.value);
                  setPage(1);
                }}
              />

              <div className={styles.searchActions}>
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

            {loadingFavorites ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "3rem" }}>
                <MdAutorenew size={40} className="the-spinner" />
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
              <Alert severity="info">No se encontraron favoritos con ese criterio</Alert>
            )}
          </>
        ) : (
          <Alert severity="info">No hay datos para mostrar</Alert>
        )}
      </div>
    </section>
  );
};

export default Favorites;
