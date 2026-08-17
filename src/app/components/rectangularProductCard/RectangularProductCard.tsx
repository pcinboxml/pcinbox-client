"use client";

import { Dispatch, SetStateAction, useMemo, useState } from "react";
import { MdAutorenew, MdShoppingCart } from "react-icons/md";
import ProductI from "@/app/interfaces/products/product.interface";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import useCard from "@/app/components/card/useCard";
import BranchSelector from "@/app/components/branchSelector/BranchSelector";
import BranchStockTooltip from "@/app/components/branchStockTooltip/BranchStockTooltip";
import ProductImageCarousel from "@/app/components/productImageCarousel/ProductImageCarousel";
import ProductRatingSummary from "@/app/components/productRatingSummary/ProductRatingSummary";
import {
  FavoriteActionButton,
  ProductActionButtonsRow,
  ShareActionButton,
} from "@/app/components/productActionButtons/ProductActionButtons";
import { getShareProductUrl } from "@/app/lib/getSiteUrl";
import styles from "@/app/result-search-category/result-search-category.module.css";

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
  const { setDataModal } = useTheContext();
  const { handleAddProductCart, isAdding } = useCard();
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
      <ProductActionButtonsRow style={{ marginLeft: "auto" }}>
        <FavoriteActionButton
          isFavorite={isFavorite}
          loading={favoriteLoading}
          onClick={handleFavorite}
        />
        <ShareActionButton
          onClick={() => handleShare(getShareProductUrl(product.idProduct))}
        />
      </ProductActionButtonsRow>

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

              <ProductRatingSummary
                averageRating={averageRating}
                reviews={product.reviews}
                productId={product.idProduct}
              />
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
