"use client";
import "./card.css";
import Rating from "@mui/material/Rating";
import { MdAutorenew, MdShoppingCart } from "react-icons/md";
import useService from "@/app/services/useService";
import ProductI from "@/app/interfaces/products/product.interface";
import useCard from "./useCard";
import { useMemo } from "react";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import { getTopFeatures } from "./featureIcons";
import BranchStockTooltip from "../branchStockTooltip/BranchStockTooltip";
import BranchSelector from "../branchSelector/BranchSelector";
import { useTheContext } from "@/app/services/globalContext";
import ProductImageCarousel from "../productImageCarousel/ProductImageCarousel";

function resolveProductImages(product: ProductI): string[] {
  const raw =
    (product as any).imageUrl ??
    (product as any).image_url ??
    (product as any).imageUrls ??
    [];
  if (!Array.isArray(raw)) return [];
  return raw.filter((img): img is string => typeof img === "string" && img.length > 0);
}

const Card = ({ product }: { product: ProductI }) => {
  const { onRouterLink, formatCurrency } = useService();
  const { setDataModal, hasToken } = useTheContext();
  const { handleAddProductCart, isAdding } = useCard();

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

  const handleComprarAhora = () => {
    if (!hasToken) {
      setDataModal({
        title: "Información",
        isOpen: true,
        message: "Necesitas iniciar sesión",
        type: "info",
        showActions: true,
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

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

  return (
    <div className="mi-card">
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

      <div className="card-body">
        <a
          role="button"
          className="name-product"
          title={product.name}
          onClick={goToDetails}
        >
          {product.name}
        </a>

        <span className="code">SKU: {product.sku}</span>

        <div className="rating-row">
          <Rating
            name={`card-rating-${product.idProduct}`}
            max={5}
            readOnly
            value={ratingTotal}
            size="small"
            sx={{ color: "#BB3D4B" }}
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
                const features = getTopFeatures(parsed, 3);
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
                if (
                  (product?.isPC == 0 || product?.isPc == 0) &&
                  (product?.product_stock?.length ?? 0) > 0 &&
                  Number(product?.providerId) !== 1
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
                    onClose: () =>
                      setDataModal((prev) => ({ ...prev, isOpen: false })),
                    onConfirm: () =>
                      setDataModal((prev) => ({ ...prev, isOpen: false })),
                  });
                  return;
                }
                handleAddProductCart(product);
              }}
            >
              {addingThisProduct ? (
                <MdAutorenew size={18} className="the-spinner" />
              ) : product.stock > 0 ? (
                <>
                  Agregar
                  <MdShoppingCart size={16} color="white" />
                </>
              ) : (
                "No disponible"
              )}
            </button>

            <button
              type="button"
              className="buy-now-btn"
              disabled={product.stock <= 0}
              onClick={handleComprarAhora}
            >
              {product.stock > 0 ? "Comprar Ahora" : "No disponible"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Card;
