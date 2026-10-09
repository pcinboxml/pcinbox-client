"use client";
import "./card.css";
import Rating from "@mui/material/Rating";
import { MdAutorenew, MdShoppingCart } from "react-icons/md";
import useService from "@/app/services/useService";
import ProductI from "@/app/interfaces/products/product.interface";
import useCard from "./useCard";
import { Dispatch, SetStateAction, useEffect, useMemo, useState } from "react";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import {
  FEATURE_ICON_COLOR_BLUE,
  FEATURE_ICON_COLOR_DARK,
  FEATURE_ICON_COLOR_INVERSE,
  FEATURE_ICON_COLOR_LIGHT,
  FEATURE_ICON_COLOR_ORANGE,
  FEATURE_ICON_COLOR_PURPLE,
  getTopFeatures,
} from "./featureIcons";
import BranchStockTooltip from "../branchStockTooltip/BranchStockTooltip";
import { useTheContext } from "@/app/services/globalContext";
import ProductImageCarousel from "../productImageCarousel/ProductImageCarousel";
import HalloweenAccent from "@/app/components/halloweenDecor/HalloweenAccent";
import {
  FavoriteActionButton,
  ProductActionButtonsRow,
  ShareActionButton,
} from "@/app/components/productActionButtons/ProductActionButtons";
import { getShareProductUrl } from "@/app/lib/getSiteUrl";
import {
  needsBranchSelector,
  openBranchSelectorModal,
} from "@/app/utils/branchSelectorModal";
import { useThemeMode } from "@/app/providers/ThemeProvider";

function resolveProductImages(product: ProductI): string[] {
  const raw =
    (product as any).imageUrl ??
    (product as any).image_url ??
    (product as any).imageUrls ??
    [];
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (img): img is string => typeof img === "string" && img.length > 0,
  );
}

const Card = ({ product }: { product: ProductI }) => {
  const { onRouterLink, formatCurrency, handleToggleFavorites, handleShare } =
    useService();
  const { setDataModal, hasToken } = useTheContext();
  const { theme } = useThemeMode();
  const { handleAddProductCart, isAdding } = useCard();
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [isFavorite, setIsFavorite] = useState(
    Boolean((product as any)?.isFavorite),
  );
  const featureIconColor =
    theme === "orange"
      ? FEATURE_ICON_COLOR_ORANGE
      : theme === "purple"
        ? FEATURE_ICON_COLOR_PURPLE
        : theme === "blue"
          ? FEATURE_ICON_COLOR_BLUE
          : theme === "dark"
            ? FEATURE_ICON_COLOR_DARK
            : theme === "inverse"
              ? FEATURE_ICON_COLOR_INVERSE
              : FEATURE_ICON_COLOR_LIGHT;

  useEffect(() => {
    setIsFavorite(Boolean((product as any)?.isFavorite));
  }, [product.idProduct, (product as any)?.isFavorite]);

  const addingThisProduct = isAdding(product);
  const images = useMemo(() => resolveProductImages(product), [product]);

  const ratingTotal = useMemo(() => {
    if (!product.reviews?.length) return 0;
    return (
      product.reviews.reduce((sum, review) => sum + review.rating, 0) /
      product.reviews.length
    );
  }, [product.reviews]);

  const stockClass =
    product.stock === undefined || product.stock <= 0
      ? "stock-dot-out"
      : product.stock > 10
        ? "stock-dot-high"
        : "stock-dot-low";

  const stockLabel =
    product.stock === 0
      ? "Sin stock"
      : product.stock < 10
        ? `¡Solo ${product.stock} pzas!`
        : `${product.stock} pzas.`;

  const goToDetails = () => {
    onRouterLink(`/detailsProduct/${product.idProduct}`);
  };

  const applyFavoriteLocal: Dispatch<SetStateAction<ProductI[]>> = (action) => {
    setIsFavorite((was) => {
      const current = [
        { ...product, isFavorite: was } as ProductI & { isFavorite: boolean },
      ];
      const next =
        typeof action === "function" ? action(current as ProductI[]) : action;
      const match = next.find(
        (item) => Number(item.idProduct) === Number(product.idProduct),
      );
      return Boolean((match as any)?.isFavorite);
    });
  };

  const handleFavorite = async () => {
    setFavoriteLoading(true);
    try {
      await handleToggleFavorites(
        isFavorite,
        Number(product.idProduct),
        applyFavoriteLocal,
        applyFavoriteLocal,
      );
    } finally {
      setFavoriteLoading(false);
    }
  };

  return (
    <div className="mi-card">
      <div className="card-media">
        <div className="card-action-buttons">
          <ProductActionButtonsRow>
            <FavoriteActionButton
              size="sm"
              isFavorite={isFavorite}
              loading={favoriteLoading}
              onClick={handleFavorite}
            />
            <ShareActionButton
              size="sm"
              onClick={() => handleShare(getShareProductUrl(product.idProduct))}
            />
          </ProductActionButtonsRow>
        </div>
        <div className="container-img">
          <ProductImageCarousel
            images={images}
            imageClassName="card-product-img"
            slideClassName="squareCarouselSlide"
            imageSizes="(max-width: 768px) 45vw, 254px"
            imageTransform="tr=w-400,q-70,f-auto"
            onNavigate={goToDetails}
          />
        </div>
      </div>

      <div className="card-body">
        <a
          role="button"
          className="name-product"
          title={product.name}
          onClick={goToDetails}
        >
          <HalloweenAccent seed={`card-name-${product.idProduct}`} />
          {product.name}
        </a>

        <span className="code">
          <HalloweenAccent seed={`card-sku-${product.idProduct}`} />
          SKU: {product.sku}
        </span>

        <div className="rating-row">
          <Rating
            name={`card-rating-${product.idProduct}`}
            max={5}
            readOnly
            value={ratingTotal}
            size="small"
            sx={{ color: "var(--app-brand)" }}
          />
          <span className="review-count">({product.reviews?.length ?? 0})</span>
        </div>

        {product.caracteristicas ? (
          <div className="feat-block">
            {(() => {
              try {
                const parsed =
                  typeof product.caracteristicas === "string"
                    ? JSON.parse(product.caracteristicas)
                    : product.caracteristicas;
                const features = getTopFeatures(parsed, 3, featureIconColor);
                if (!features.length) return null;
                return (
                  <>
                    {features.map((feat, i) => (
                      <div key={i} className="feat-row">
                        <ImageWithFallback
                          src={feat.icon}
                          alt=""
                          width={18}
                          height={18}
                          style={{ flexShrink: 0 }}
                        />
                        <span className="feat-text">{feat.label}</span>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="feat-more"
                      onClick={goToDetails}
                    >
                      <HalloweenAccent seed={`card-more-${product.idProduct}`} />
                      Ver más
                    </button>
                  </>
                );
              } catch {
                return null;
              }
            })()}
          </div>
        ) : null}

        <div className="price-stock-row">
          <span className="costoProducto">
            {formatCurrency(Number(product.price))}
          </span>
          <div className="stock-row">
            <span className={`stock-dot ${stockClass}`} aria-hidden />
            <BranchStockTooltip product={product}>
              <span className="stock">{stockLabel}</span>
            </BranchStockTooltip>
          </div>
        </div>

        <div className="actions-product">
          <div className="buttons">
            <button
              type="button"
              className="add-btn"
              disabled={addingThisProduct || product.stock <= 0}
              onClick={() => {
                if (needsBranchSelector(product)) {
                  openBranchSelectorModal(setDataModal, hasToken, product);
                  return;
                }
                handleAddProductCart(product);
              }}
            >
              {addingThisProduct ? (
                <MdAutorenew size={18} className="the-spinner" />
              ) : product.stock > 0 ? (
                <>
                  <HalloweenAccent seed={`card-add-${product.idProduct}`} />
                  Agregar
                  <MdShoppingCart size={16} color="currentColor" />
                </>
              ) : (
                "No disponible"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Card;
