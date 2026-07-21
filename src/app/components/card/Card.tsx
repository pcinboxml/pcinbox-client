"use client";
import "./card.css";
import Rating from "@mui/material/Rating";
import { MdArrowDropDown, MdAutorenew, MdStar } from "react-icons/md";
import useService from "@/app/services/useService";
import ProductI from "@/app/interfaces/products/product.interface";
import useCard from "./useCard";
import { Carousel } from "react-responsive-carousel";
import { Box, Tooltip, styled, useMediaQuery } from "@mui/material";
import { useMemo, useState } from "react";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import { getTopFeatures } from "./featureIcons";
import BranchStockTooltip from "../branchStockTooltip/BranchStockTooltip";
import BranchSelector from "../branchSelector/BranchSelector";
import { useTheContext } from "@/app/services/globalContext";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";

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

const Card = ({ product }: { product: ProductI }) => {
  const isMobile = useMediaQuery("(max-width:768px)");
  const [openTooltip, setOpenTooltip] = useState<boolean>(false);
  const { onRouterLink, formatCurrency } = useService();
  const { setDataModal } = useTheContext();
  const {
    handleAddProductCart,
    calcPorcentaje,
    CustomNextArrow,
    CustomPrevArrow,
    isAdding,
    ratingProgress,
  } = useCard();

  const addingThisProduct = isAdding(product);

  const ratingTotal = useMemo(() => {
    const promedio =
      product.reviews.length > 0
        ? product.reviews.reduce((sum, review) => sum + review.rating, 0) /
          product.reviews.length
        : 0;
    return promedio;
  }, [product]);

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
                  <ImageWithFallback
                    src={`${img}?tr=w-600,q-70,f-auto`}
                    alt="producto"
                    width={150}
                    height={150}
                    style={{
                      objectFit: "contain",
                      height: "auto",
                      maxHeight: "160px",
                      width: "100%",
                      margin: "0 auto",
                    }}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    priority={i === 0}
                  />
                  {/* <ImgWithFallback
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
            : [
                <div key="no-img">
                  <ImgWithFallback
                    src="/imagen-no-encontrada.png"
                    alt="Sin imágenes"
                    style={{
                      objectFit: "contain",
                      height: "auto",
                      maxHeight: "160px",
                      width: "100%",
                      margin: "0 auto",
                    }}
                  />
                </div>
              ]}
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
            disableHoverListener={isMobile}
            disableFocusListener={isMobile}
            disableTouchListener={isMobile}
            title={
              <div className="w-full  flex justify-center">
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
                      {product.reviews.length.toLocaleString()} Opiniones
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
                                {product.reviews.reduce((acc, item) => {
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

                    <a
                      role="button"
                      onClick={() =>
                        onRouterLink(`/review?idProduct=${product.idProduct}`)
                      }
                      style={{
                        display: "block",
                        color: "#BB3D4B",
                        textAlign: "center",
                        fontSize: "17px",
                        textDecoration: "none",
                      }}
                    >
                      Ver todas las ({product.reviews.length.toLocaleString()})
                      opiniones
                    </a>
                  </div>
                </Box>
              </div>
            }
          >
            <div className="flex">
              <button
                onClick={() => {
                  //if (isMobile) {
                  setOpenTooltip((prev) => !prev);
                  //}
                }}
                className="flex justify-center items-center border"
                style={{ marginLeft: "5px", borderRadius: "2px" }}
              >
                <MdArrowDropDown size={10} color="gray" />
              </button>
            </div>
          </StyledTooltip>
          <a style={{ marginLeft: "5px" }}>
            {product.reviews
              .filter((item) => item.productId == product.idProduct)
              .length.toLocaleString()}{" "}
            opiniones
          </a>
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
                  <ImageWithFallback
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
          <BranchStockTooltip product={product}>
            <span className="stock">Disponible: {product.stock} pzas.</span>
          </BranchStockTooltip>
        </div>
      </div>
    </div>
  );
};

export default Card;
