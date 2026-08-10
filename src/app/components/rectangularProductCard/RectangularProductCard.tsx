"use client";

import { Dispatch, SetStateAction, useMemo, useState } from "react";
import { Box, Rating, Tooltip, styled } from "@mui/material";
import { Heart, Share2 } from "lucide-react";
import {
  MdArrowDropDown,
  MdAutorenew,
  MdShoppingCart,
  MdStar,
} from "react-icons/md";
import ProductI from "@/app/interfaces/products/product.interface";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import useCard from "@/app/components/card/useCard";
import BranchSelector from "@/app/components/branchSelector/BranchSelector";
import BranchStockTooltip from "@/app/components/branchStockTooltip/BranchStockTooltip";
import ProductImageCarousel from "@/app/components/productImageCarousel/ProductImageCarousel";
import { getShareProductUrl } from "@/app/lib/getSiteUrl";
import styles from "@/app/result-search-category/result-search-category.module.css";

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

function resolveProductImages(product: ProductI): string[] {
  if (Array.isArray(product.imageUrl) && product.imageUrl.length > 0) {
    return product.imageUrl;
  }
  const legacy = (product as any).image_url;
  if (Array.isArray(legacy) && legacy.length > 0) return legacy;
  return [];
}

function parseCaracteristicas(product: ProductI): Array<{ prop?: string; value?: string }> {
  try {
    const raw = product.caracteristicas as any;
    if (!raw) return [];
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

type RectangularProductCardProps = {
  product: ProductI;
  /** Actualiza la lista padre al marcar/desmarcar favorito. */
  setProducts?: Dispatch<SetStateAction<ProductI[]>>;
};

export default function RectangularProductCard({
  product,
  setProducts,
}: RectangularProductCardProps) {
  const { onRouterLink, formatCurrency, handleToggleFavorites, handleShare } =
    useService();
  const { setDataModal, hasToken } = useTheContext();
  const { handleAddProductCart, calcPorcentaje, isAdding, ratingProgress } =
    useCard();
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const noopSetProducts: Dispatch<SetStateAction<ProductI[]>> = () => undefined;

  const adding = isAdding(product);
  const images = useMemo(() => resolveProductImages(product), [product]);
  const caracteristicas = useMemo(
    () => parseCaracteristicas(product),
    [product],
  );

  const averageRating = useMemo(() => {
    const reviews = product.reviews ?? [];
    if (!reviews.length) return 0;
    return (
      reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) /
      reviews.length
    );
  }, [product.reviews]);

  const reviewsCount = product.reviews?.length || 0;
  const isFavorite = Boolean((product as any)?.isFavorite);

  const handleBuyNow = () => {
    setDataModal({
      isOpen: true,
      message: (
        <div className="border">
          <BranchSelector productSelected={product} comprarAhora={true} />
        </div>
      ),
      title: "",
      type: "success",
      showActions: false,
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
    });
  };

  const handleAdd = () => {
    const stockRows = product?.product_stock;
    if (
      (product?.isPC == 0 || (product as any)?.isPc == 0) &&
      Array.isArray(stockRows) &&
      stockRows.length > 0 &&
      Number(product?.providerId) != 1
    ) {
      setDataModal({
        isOpen: true,
        message: (
          <div className="border">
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
    void handleAddProductCart(product);
  };

  const handleFavorite = async () => {
    if (!hasToken) {
      setDataModal({
        title: "Información",
        isOpen: true,
        message: "Necesitas iniciar sesión",
        type: "info",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
      return;
    }
    setFavoriteLoading(true);
    try {
      const updater = setProducts ?? noopSetProducts;
      await handleToggleFavorites(
        isFavorite,
        Number(product.idProduct),
        updater,
        updater,
      );
    } finally {
      setFavoriteLoading(false);
    }
  };

  return (
    <div className={styles.productCard}>
      <div className="flex justify-end" style={{ marginLeft: "auto" }}>
        <button
          disabled={favoriteLoading}
          onClick={() => {
            void handleFavorite();
          }}
          aria-label={
            isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"
          }
          className={`
            group relative flex h-10 w-10 items-center justify-center
            rounded-[10px] border-none backdrop-blur-sm
            transition-all duration-200 active:scale-95
            ${
              isFavorite
                ? "bg-red-900/70 text-red-300 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.5)] hover:bg-red-700/85 hover:text-white"
                : "bg-black/55 text-red-400 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.25)] hover:bg-red-800/75 hover:text-white"
            }
          `}
        >
          <Heart
            size={18}
            fill={isFavorite ? "currentColor" : "none"}
            strokeWidth={isFavorite ? 0 : 1.75}
          />
        </button>

        <button
          title="Compartir"
          onClick={async () => {
            await handleShare(getShareProductUrl(product.idProduct));
          }}
          aria-label="Compartir"
          className="
            group relative flex h-10 w-10 items-center justify-center
            rounded-[10px] border-none backdrop-blur-sm
            bg-slate-900/55 text-yellow-400
            shadow-[inset_0_0_0_1px_rgba(96,165,250,0.2)]
            transition-all duration-200
            hover:bg-blue-800/75 hover:text-white
            active:scale-95
          "
        >
          <Share2 size={18} strokeWidth={1.75} />
        </button>
      </div>

      <div className={styles.productRow}>
        <div className={styles.productInfo}>
          <div className={styles.itemComponent}>
            <a
              role="button"
              onClick={() =>
                onRouterLink(`/detailsProduct/${product.idProduct}`)
              }
              className={styles.productName}
            >
              {product.name}
            </a>

            <div className={styles.skuRatingGrid}>
              <div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <span style={{ color: "#808080" }}>
                    SKU: {product.sku || "—"}
                  </span>
                  {product.upc ? (
                    <span style={{ fontWeight: "bold" }}>
                      UPC:
                      <span
                        style={{
                          fontWeight: "normal",
                          marginLeft: 4,
                        }}
                      >
                        {product.upc}
                      </span>
                    </span>
                  ) : null}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <Rating
                  name={`rect-rating-${product.idProduct}`}
                  max={5}
                  readOnly
                  value={averageRating}
                  size="medium"
                  sx={{ color: "#BB3D4B" }}
                />
                <div style={{ display: "flex", alignItems: "center" }}>
                  <StyledTooltip
                    title={
                      <div style={{ width: "100%" }}>
                        <Box>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                            }}
                          >
                            <Rating
                              value={averageRating}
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
                              {reviewsCount.toLocaleString()} Opiniones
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
                                      width: `${calcPorcentaje(product, progressRating).percentage}%`,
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
                                  {progressRating.rating}
                                </span>
                                <MdStar color="#ccc" size={20} />
                              </div>
                            ))}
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
                      }}
                    >
                      <MdArrowDropDown size={10} color="gray" />
                    </button>
                  </StyledTooltip>
                  <a style={{ marginLeft: 5, whiteSpace: "nowrap" }}>
                    {reviewsCount.toLocaleString()} opiniones
                  </a>
                </div>
              </div>
            </div>

            <div className={styles.detailGrid}>
              <div>
                {caracteristicas.length > 0 ? (
                  <ul
                    style={{
                      listStyle: "none",
                      padding: 0,
                      margin: 0,
                    }}
                  >
                    {caracteristicas.slice(0, 6).map((carac, index) => (
                      <li
                        key={index}
                        style={{ fontSize: 13, marginTop: 4 }}
                      >
                        <span style={{ fontWeight: "bold" }}>
                          {carac.prop}:{" "}
                        </span>
                        <span
                          style={{
                            fontStyle: "italic",
                            wordBreak: "break-word",
                          }}
                        >
                          {carac.value && String(carac.value).length > 70
                            ? `${String(carac.value).slice(0, 70)}...`
                            : carac.value || "—"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span>Sin características</span>
                )}
              </div>

              <div style={{ padding: "0 12px" }}>
                <span style={{ fontSize: 20, fontWeight: "bold" }}>
                  {formatCurrency(Number(product.price))}
                </span>
                <div className={styles.stockRow}>
                  <span
                    className={`${styles.stockDot} ${
                      product?.stock === undefined
                        ? styles.stockDotOut
                        : product.stock > 10
                          ? styles.stockDotHigh
                          : product.stock > 0
                            ? styles.stockDotLow
                            : styles.stockDotOut
                    }`}
                  />
                  <BranchStockTooltip product={product}>
                    <span className={styles.stockText}>
                      {product.stock === 0
                        ? "Sin stock"
                        : product.stock < 10
                          ? `¡Solo quedan ${product.stock} pzas!`
                          : `Disponibles: ${product.stock} pzas.`}
                    </span>
                  </BranchStockTooltip>
                </div>
              </div>

              <div className={styles.addToCartWrapper}>
                <button
                  disabled={adding || product.stock == 0}
                  className={`${styles.addToCartBtn} bg-[#BB3D4B] text-white px-4 py-2 rounded flex items-center gap-2`}
                  onClick={handleAdd}
                >
                  {adding ? (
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
                  className="w-full bg-[#BB3D4B] text-white px-4 py-1 rounded flex items-center justify-center mt-2"
                  disabled={product?.stock === 0}
                  onClick={handleBuyNow}
                >
                  {product?.stock !== 0 ? "Comprar Ahora" : "No disponible"}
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
            onNavigate={() =>
              onRouterLink(`/detailsProduct/${product.idProduct}`)
            }
          />
        </div>
      </div>
    </div>
  );
}
