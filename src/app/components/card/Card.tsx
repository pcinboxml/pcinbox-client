"use client";
import "./card.css";
import Rating from "@mui/material/Rating";
import { MdArrowDropDown, MdAutorenew, MdStar } from "react-icons/md";
import useService from "@/app/services/useService";
import ProductI from "@/app/interfaces/products/product.interface";
import useCard from "./useCard";
import { Carousel } from "react-responsive-carousel";
import { Box, Tooltip, styled } from "@mui/material";
import { useMemo, useState } from "react";
import Image from "next/image";
import { getTopFeatures } from "./featureIcons";

const StyledTooltip = styled(({ className, ...props }: any) => (
  <Tooltip
    {...props}
    arrow
    disableInteractive={false}
    classes={{ popper: className }}
  />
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

const Card = ({ product }: { product: ProductI }) => {
  const [openTooltip, setOpenTooltip] = useState<boolean>(false);
  const { onRouterLink, formatCurrency } = useService();
  const {
    handleAddProductCart,
    calcPorcentaje,
    CustomNextArrow,
    CustomPrevArrow,
    loadingAgregar,
    ratingProgress,
  } = useCard();

  const reviews = product.reviews ?? [];
  const reviewsCount = product.reviewsCount ?? reviews.length;

  const goToReviews = () => {
    if (!product.idProduct) return;
    setOpenTooltip(false);
    onRouterLink(`/review?idProduct=${product.idProduct}`);
  };

  const ratingTotal = useMemo(() => {
    if (product.averageRating !== undefined) return product.averageRating;
    const promedio =
      reviews.length > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length
        : 0;
    return promedio;
  }, [product, reviews]);

  return (
    <div className="mi-card border">
      <div className="container-img">
        <Carousel
          showIndicators={true}
          showThumbs={false}
          showStatus={false}
          showArrows={true}
          onClickItem={() => {
            onRouterLink(`/detailsProduct/${product.idProduct}`);
          }}
        >
          {product.imageUrl && product.imageUrl.length > 0
            ? product.imageUrl.map((img: string, i: number) => (
                <div key={i}>
                  <Image
                    src={`${img}?tr=w-600,q-70,f-auto`}
                    alt="producto"
                    width={150}
                    height={150}
                    style={{
                      objectFit: "contain",
                      height: "150px",
                      width: "150px",
                      marginTop: "12px",
                    }}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    priority={i === 0}
                  />
                  {/* <img
                    src={img}
                    loading="lazy"
                    style={{
                      objectFit: "contain",
                      height: "150px",
                      marginTop: "12px",
                    }}
                  /> */}
                </div>
              ))
            : [<div key="no-img">Sin imágenes</div>]}
        </Carousel>
        {/* </div> */}
      </div>
      <div className="container-rating">
        <div className="rating">
          <Rating
            name="simple-controlled"
            max={5}
            readOnly
            value={ratingTotal}
            size="medium"
            sx={{
              color: "#BB3D4B",
            }}
          />
        </div>
        {/* {product.reviews && product.reviews.length > 0 && ( */}
        <div className="comments flex">
          <StyledTooltip
            open={openTooltip}
            onClose={() => setOpenTooltip(false)}
            disableHoverListener
            disableFocusListener
            disableTouchListener
            slotProps={{
              popper: {
                sx: { pointerEvents: "auto", zIndex: 1300 },
              },
              tooltip: {
                sx: { pointerEvents: "auto" },
              },
            }}
            title={
              <div
                className="w-full flex justify-center"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <Box>
                  <div className="w-full flex items-center">
                    <Rating
                      value={product.rating}
                      readOnly
                      size="medium"
                      precision={0.5}
                      sx={{
                        color: "#BB3D4B",
                      }}
                    />

                    <span className="text-[#666666] font-bold text-[18px] block mx-2">
                      {reviewsCount.toLocaleString()} Opiniones
                    </span>
                  </div>
                  <div className="mt-2">
                    <span className="text-[#808080] text-[16px] ">
                      {product.rating} estrellas
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols[1fr_auto] w-full">
                    {ratingProgress &&
                      ratingProgress.map((progressRating) => {
                        return (
                          <div
                            className="flex items-center mb-2"
                            key={progressRating.id}
                          >
                            <div
                              className="barProgress"
                              style={{
                                width: "200px",
                                height: "15px",
                                borderRadius: "5px",
                                background: "#E7E7E7",
                                position: "relative",
                              }}
                            >
                              <div
                                style={{
                                  width: calcPorcentaje(
                                    product,

                                    progressRating,
                                  ).percentage,
                                  height: "15px",
                                  top: "0",
                                  left: "0",
                                  bottom: "0",
                                  background: "#BB3D4B",
                                  borderRadius: "5px",
                                }}
                              ></div>
                            </div>
                            <div className="text-[15px] text-[#606060] font-bold mx-2">
                              {calcPorcentaje(product, progressRating).rating}
                            </div>
                            <div>
                              <MdStar color="#ccc" size={20} />
                            </div>

                            <div>
                              <span className="text-[#ccc] text-[13px] mx-1">
                                (
                                 {product.starCounts !== undefined
                                   ? product.starCounts[String(progressRating.rating)] ?? 0
                                   : reviews.reduce((acc, item) => {
                                       if (item.rating === progressRating.rating) {
                                         return acc + 1;
                                       }
                                       return acc;
                                     }, 0)}
                                )
                              </span>
                            </div>
                          </div>
                        );
                      })}

                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        goToReviews();
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      style={{
                        display: "block",
                        width: "100%",
                        border: "none",
                        background: "transparent",
                        color: "#BB3D4B",
                        textAlign: "center",
                        fontSize: "17px",
                        textDecoration: "none",
                        cursor: "pointer",
                        padding: "8px 0 0",
                      }}
                    >
                      Ver todas las ({reviewsCount.toLocaleString()})
                      opiniones
                    </button>
                  </div>
                </Box>
              </div>
            }
          >
            <div className="flex">
              <button
                type="button"
                onClick={() => setOpenTooltip((prev) => !prev)}
                className="flex justify-center items-center border"
                style={{ marginLeft: "5px", borderRadius: "2px" }}
              >
                <MdArrowDropDown size={10} color="gray" />
              </button>
            </div>
          </StyledTooltip>
          <button
            type="button"
            className="reviews-count-btn"
            style={{ marginLeft: "5px", cursor: "pointer" }}
            onClick={goToReviews}
          >
            {reviewsCount.toLocaleString()} opiniones
          </button>
        </div>
        {/* )} */}
      </div>

      <div className="container-description">
        <span className="name-product" title={product.name}>
          {product.name && product.name.length > 20
            ? `${product.name.slice(0, 20)}...`
            : product.name}
        </span>
        <span className="code">{product.sku}</span>
      </div>
    
      {product.caracteristicas && (
        <div className="feat-block">
          {(() => {
            try {
              const parsed =
                typeof product.caracteristicas == "string"
                  ? JSON.parse(product.caracteristicas)
                  : product.caracteristicas;
              const features = getTopFeatures(parsed, 3);
              return features.map((feat, i) => (
                <div key={i} className="feat-row">
                  <Image
                    src={feat.icon}
                    alt="Imagen de caracteristica"
                    width={18}
                    height={18}
                    style={{ flexShrink: 0 }}
                  />
                  <span className="feat-text">{feat.label}</span>
                </div>
              ));
            } catch {
              return null;
            }
          })()}
          {(() => {
            const parsed =
              typeof product.caracteristicas == "string"
                ? JSON.parse(product.caracteristicas)
                : product.caracteristicas;
            const features = getTopFeatures(parsed, 3);
            if (!features.length) return null;

            return (
              features && (
                <button
                  className="bg-[#bb3d4b] text-white cursor-pointer flex justify-center items-center rounded mt-1"
                  style={{
                    padding: "5px",
                  }}
                  onClick={() => {
                    onRouterLink(`/detailsProduct/${product.idProduct}`);
                  }}
                >
                  Ver más
                </button>
              )
            );
          })()}
        </div>
      )}

      <div className="actions-product">
        <div className="buttons relative">
          <button
            disabled={loadingAgregar || product.stock <= 0}
            onClick={() => handleAddProductCart(product)}
          >
            {loadingAgregar ? (
              <MdAutorenew size={20} className="m-auto the-spinner" />
            ) : product.stock > 0 ? (
              "Agregar"
            ) : (
              "No disponible"
            )}
          </button>
        </div>

        <div className="cantidad-product">
          <span className="costoProducto">
            {formatCurrency(Number(product.price))}
          </span>
          {/* <span className="costoEnvio">Costo de envío desde $155.00.</span> */}
          <span className="stock">Disponible: {product.stock} pzas.</span>
        </div>
      </div>
    </div>
  );
};

export default Card;
