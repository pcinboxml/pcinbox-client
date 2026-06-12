"use client";
import "./detailsProduct.css";
import useDetailsProduct from "./useDetailsProducts";
import { useEffect, useRef, useState } from "react";
import useService from "../../services/useService";

import {
  MdAutorenew,
  MdFavorite,
  MdShoppingCart,
  MdClose,
  MdLocalShipping,
  MdVerified,
  MdStar,
  MdChevronLeft,
  MdChevronRight,
} from "react-icons/md";
import useFavorites from "../../services/useFavorites";
import { Alert, Box, Modal, Rating } from "@mui/material";
import { useParams } from "next/navigation";
import ReactPlayer from "react-player";
import { useTheContext } from "@/app/services/globalContext";
import BranchSelector from "@/app/components/branchSelector/BranchSelector";
import useProveedores from "@/app/services/proveedores/useProveedores";
import ProductI from "@/app/interfaces/products/product.interface";
import { Share2 } from "lucide-react";
import PaginationSection from "../../components/pagination/PaginationSection";
import {
  readListViewSession,
  writeListViewSession,
} from "../../components/pagination/listViewSession";
import { useListViewRestore } from "../../components/pagination/useListViewRestore";
import { usePaginationScroll } from "../../components/pagination/usePaginationScroll";
import useStorage from "@/app/services/useStorage";
import { CheckoutStep } from "@/app/components/timeline/checkoutSteps";

const DETAILS_REVIEWS_ANCHOR = "details-product-reviews-items";
const detailsReviewsSessionKey = (id: string) =>
  `details-product-reviews:${id}`;

const DetailsProduct = () => {
  const [dataProduct, setDataProduct] = useState<ProductI | null>();
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [addedAnimation, setAddedAnimation] = useState(false);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsOrder, setReviewsOrder] = useState("1"); // 1: Recientes, 2: Alta, 3: Baja

  // ── Magnifier lens ──
  const [lensVisible, setLensVisible] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 0, y: 0 }); // porcentaje 0-100
  const imgStageRef = useRef<HTMLDivElement>(null);
  const ZOOM_FACTOR = 2.5;
  const ZOOM_PANEL_SIZE = 380; // px del panel de zoom flotante

  const {
    quantity,
    loadingAddProduct,
    openModal,
    changeImg,
    setChangeImg,
    setOpenModal,
    handleAdd,
    handleSubstract,
    handleAddProductCart,
    handleOnChange,
    handleKeyBoard,
    // fnGetServerSession,
  } = useDetailsProduct();

  const { formatCurrency, onRouterLink, handleShare } = useService();
  const { requestGetProveedor } = useProveedores();
  const { setDataModal, hasToken, setBuyNowProduct } = useTheContext();
  const { resetCheckoutProgress } = useStorage();
  const router = useParams();
  const { idProduct } = router;
  const { handleAddFavorites, loadingFavorite } = useFavorites();

  const dateCurrent = new Date();
  const dateSend = new Date(dateCurrent);
  dateSend.setDate(dateCurrent.getDate() + 8);
  const fechaActualFormateada = dateCurrent.toLocaleDateString();
  const fechaFuturaFormateada = dateSend.toLocaleDateString();

  useEffect(() => {
    if (!idProduct) return;
    const session = readListViewSession<{
      page: number;
      sort: string;
    }>(detailsReviewsSessionKey(String(idProduct)));
    if (session?.page) setReviewsPage(session.page);
    if (session?.sort) setReviewsOrder(session.sort);
  }, [idProduct]);

  useListViewRestore(
    idProduct ? detailsReviewsSessionKey(String(idProduct)) : "details-reviews",
    dataProduct != null,
  );
  usePaginationScroll(
    DETAILS_REVIEWS_ANCHOR,
    reviewsPage,
    dataProduct != null,
  );

  useEffect(() => {
    if (idProduct) {
      const fnGetDataProduct = async () => {
        try {
          const resp = await requestGetProveedor(`/getProduct/${idProduct}`);
          resp.status == 200
            ? setDataProduct(resp.data.data.data)
            : setDataProduct(null);
        } catch (error: any) {
          setDataProduct(null);
        }
      };
      fnGetDataProduct();
    }
  }, [idProduct]);

  useEffect(() => {
    if (dataProduct?.imageUrl) {
      setChangeImg(dataProduct.imageUrl[0]);
      setActiveImgIndex(0);
    }
  }, [dataProduct?.imageUrl]);

  if (dataProduct === undefined) {
    return (
      <div className="dp-root" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "50vh", flexDirection: "column", gap: "12px" }}>
        <MdAutorenew size={50} className="the-spinner" style={{ color: "#bb3d4b" }} />
        <p style={{ color: "#808080", fontWeight: "600" }}>Cargando producto...</p>
      </div>
    );
  }

  const handlePrevImg = () => {
    if (!dataProduct?.imageUrl) return;
    const newIdx =
      activeImgIndex === 0
        ? dataProduct.imageUrl.length - 1
        : activeImgIndex - 1;
    setActiveImgIndex(newIdx);
    setChangeImg(dataProduct.imageUrl[newIdx]);
  };

  const handleNextImg = () => {
    if (!dataProduct?.imageUrl) return;
    const newIdx =
      activeImgIndex === dataProduct.imageUrl.length - 1
        ? 0
        : activeImgIndex + 1;
    setActiveImgIndex(newIdx);
    setChangeImg(dataProduct.imageUrl[newIdx]);
  };

  const handleAddToCartWithAnimation = () => {
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1200);

    if (
      (dataProduct?.isPC == 0 || dataProduct?.isPc == 0) &&
      dataProduct?.product_stock!.length > 0 &&
      Number(dataProduct?.providerId) !== 1
    ) {
      setDataModal({
        isOpen: true,
        message: (
          <div className="border">
            <BranchSelector productSelected={dataProduct} />
          </div>
        ),
        title: "",
        type: "success",
        showActions: false,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } else {
      handleAddProductCart(dataProduct!, Number(quantity));
    }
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
          setDataModal((prev) => ({
            ...prev,
            isOpen: false,
          }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({
            ...prev,
            isOpen: false,
          }));
        },
      });
      return;
    }
    if (
      (dataProduct?.isPC == 0 || dataProduct?.isPc == 0) &&
      dataProduct?.product_stock!.length > 0 &&
      Number(dataProduct?.providerId) !== 1
    ) {
      setDataModal({
        isOpen: true,
        message: (
          <div className="border">
            <BranchSelector productSelected={dataProduct} comprarAhora={true} />
          </div>
        ),
        title: "",
        type: "success",
        showActions: false,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } else {
      resetCheckoutProgress();
      localStorage.setItem("checkout_mode", "buy_now");
      localStorage.setItem(
        "checkout_step",
        String(CheckoutStep.CONFIRMAR_PRODUCTOS),
      );

      setBuyNowProduct({
        ...dataProduct,
        categoryId: dataProduct!.categoryId,
        createdAt: dataProduct!.createdAt,
        description: dataProduct!.description,
        idProduct: dataProduct!.idProduct,
        imageUrl: dataProduct!.imageUrl,
        name: dataProduct!.name,
        price: dataProduct!.price,
        providerId: dataProduct!.providerId,
        stock: dataProduct!.stock,
        rating: dataProduct!.rating,
        reviews: dataProduct!.reviews,
        quantity: Number(quantity),
        sku: dataProduct!.sku,
        isPC: dataProduct?.isPC,
        isPc: dataProduct?.isPc,
        caracteristicas: dataProduct?.caracteristicas,
        height: dataProduct?.height,
        idProductExt: dataProduct?.idProductExt,
        largo: dataProduct?.largo,
        storeId: dataProduct?.storeId,
        upc: dataProduct?.upc,
        width: dataProduct?.width,
        product_stock: dataProduct?.product_stock,
      });
      localStorage.setItem(
        "buyNowProduct",
        JSON.stringify({
          ...dataProduct,
          categoryId: dataProduct!.categoryId,
          createdAt: dataProduct!.createdAt,
          description: dataProduct!.description,
          idProduct: dataProduct!.idProduct,
          imageUrl: dataProduct!.imageUrl,
          name: dataProduct!.name,
          price: dataProduct!.price,
          providerId: dataProduct!.providerId,
          stock: dataProduct!.stock,
          rating: dataProduct!.rating,
          reviews: dataProduct!.reviews,
          quantity: Number(quantity),
          sku: dataProduct!.sku,
          isPC: dataProduct?.isPC,
          isPc: dataProduct?.isPc,
          caracteristicas: dataProduct?.caracteristicas,
          height: dataProduct?.height,
          idProductExt: dataProduct?.idProductExt,
          largo: dataProduct?.largo,
          storeId: dataProduct?.storeId,
          upc: dataProduct?.upc,
          width: dataProduct?.width,
          product_stock: dataProduct?.product_stock,
        }),
      );
      onRouterLink("/confirma-productos");

      return;

      // handleAddProductCart(dataProduct!, Number(quantity));
    }
  };

  // ── Magnifier mouse handler ──
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = imgStageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setLensPos({
      x: Math.min(100, Math.max(0, x)),
      y: Math.min(100, Math.max(0, y)),
    });
  };

  const stockStatus =
    dataProduct?.stock === undefined
      ? null
      : dataProduct.stock > 10
        ? "high"
        : dataProduct.stock > 0
          ? "low"
          : "out";

  const REVIEWS_PER_PAGE = 4;
  const totalReviews = dataProduct?.reviews?.length || 0;
  const totalReviewsPages = Math.ceil(totalReviews / REVIEWS_PER_PAGE);

  const sortedReviews = dataProduct?.reviews
    ? [...dataProduct.reviews].sort((a: any, b: any) => {
        if (reviewsOrder === "2") return b.rating - a.rating;
        if (reviewsOrder === "3") return a.rating - b.rating;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      })
    : [];

  const currentReviews = sortedReviews.slice(
    (reviewsPage - 1) * REVIEWS_PER_PAGE,
    reviewsPage * REVIEWS_PER_PAGE
  );

  return (
    <div className="dp-root">
      {dataProduct === null ? (
        <div className="dp-empty">
          <Alert severity="info">Sin contenido disponible</Alert>
        </div>
      ) : (
        <div className="dp-wrapper">
          {/* ── BREADCRUMB / TITLE BAND ── */}
          <div className="dp-top-band">
            {/* <span className="dp-category-badge">
              <MdVerified size={13} /> Producto Verificado
            </span> */}
            <h1 className="dp-title">{dataProduct?.name}</h1>
            {/* <div className="dp-meta-row">
              <span className="dp-sku">{dataProduct?.sku}</span>
              <div className="dp-stars">
                {[1, 2, 3, 4, 5].map((s) => (
                  <MdStar
                    key={s}
                    size={14}
                    color={s <= 4 ? "#f5a623" : "#ccc"}
                  />
                ))}
                <span className="dp-rating-count">(4.0)</span>
              </div>
            </div> */}
          </div>

          {/* ── MAIN GRID ── */}
          <div className="dp-main-grid relative">
            {/* LEFT: IMAGE GALLERY */}
            <div className="dp-gallery">
              {/* Stage con lupa */}

              <div className="dp-img-wrapper">
                <div
                  ref={imgStageRef}
                  className="dp-img-stage"
                  onMouseMove={handleMouseMove}
                  onMouseEnter={() => setLensVisible(true)}
                  onMouseLeave={() => setLensVisible(false)}
                  onClick={() => setOpenModal(true)}
                >
                  <img
                    src={dataProduct?.imageUrl?.[activeImgIndex] ?? null}
                    alt={dataProduct?.name}
                    className="dp-main-img"
                  />

                  {/* Lente cuadrada que sigue el cursor */}
                  {lensVisible && (
                    <div
                      className="dp-lens"
                      style={{
                        left: `calc(${lensPos.x}% - 50px)`,
                        top: `calc(${lensPos.y}% - 50px)`,
                      }}
                    />
                  )}

                  <button
                    className="dp-nav-btn dp-nav-prev"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePrevImg();
                    }}
                  >
                    <MdChevronLeft size={22} />
                  </button>
                  <button
                    className="dp-nav-btn dp-nav-next"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNextImg();
                    }}
                  >
                    <MdChevronRight size={22} />
                  </button>

                  {!lensVisible && (
                    <span className="dp-zoom-hint">
                      🔍 Pasa el cursor para ampliar
                    </span>
                  )}
                </div>

                {/* Panel de zoom flotante a la derecha */}
                {lensVisible && (
                  <div
                    className="dp-zoom-panel"
                    style={{
                      width: `${ZOOM_PANEL_SIZE}px`,
                      height: `${ZOOM_PANEL_SIZE}px`,
                      backgroundImage: `url(${dataProduct?.imageUrl?.[activeImgIndex] ?? ""})`,
                      backgroundSize: `${ZOOM_FACTOR * 100}%`,
                      backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                    }}
                  />
                )}
              </div>

              {/* Thumbnails */}
              {dataProduct?.imageUrl && dataProduct.imageUrl.length > 1 && (
                <div className="dp-thumbs">
                  {dataProduct.imageUrl.map((img: string, i: number) => (
                    <div
                      key={i}
                      className={`dp-thumb ${i === activeImgIndex ? "dp-thumb--active" : ""}`}
                      onClick={() => {
                        setActiveImgIndex(i);
                        setChangeImg(img);
                      }}
                    >
                      <img src={img} alt={`Vista ${i + 1}`} loading="lazy" />
                    </div>
                  ))}
                </div>
              )}

              <p className="dp-img-disclaimer">
                * Las imágenes son ilustrativas y pueden variar según
                inventario.
              </p>
            </div>

            {/* RIGHT: PRODUCT INFO */}
            <div className="dp-info-panel">
              {/* Price block */}
              <div className="flex justify-end items-center">
                <button
                  title="Compartir"
                  onClick={async () => {
                    await handleShare(
                      "Producto",
                      dataProduct?.name! || dataProduct?.description!,
                      `${process.env.NEXT_PUBLIC_NODE_ENV === "local" ? `http://localhost:3000/detailsProduct/${dataProduct?.idProduct}` : `https://www.pcinbox.com.mx/detailsProduct/${dataProduct?.idProduct}`}`,
                    );
                  }}
                  aria-label="Compartir"
                  className="
          group relative flex h-10 w-10 items-center justify-center
          rounded-lg border border-neutral-200 bg-transparent text-neutral-400
          transition-all duration-150
          hover:border-blue-200 hover:bg-blue-50 hover:text-blue-500
          active:scale-95
        "
                >
                  <Share2
                    size={18}
                    className="transition-transform duration-150 group-active:scale-90"
                    strokeWidth={1.75}
                  />
                </button>
              </div>
              <div className="dp-price-block">
                <span className="dp-price">
                  {formatCurrency(Number(dataProduct?.price))}
                </span>
              </div>

              <div className="dp-trust-row">
                <p>
                  <b>UPC</b>: {dataProduct?.upc}
                </p>
              </div>

              {/* Description */}
              {dataProduct?.description && (
                <p className="dp-description">
                  {dataProduct.description.length > 160
                    ? `${dataProduct.description.slice(0, 160)}…`
                    : dataProduct.description}
                </p>
              )}

              {/* Trust chips */}
              <div className="dp-trust-row">
                <span className="dp-chip">
                  <MdLocalShipping size={14} /> Envío rápido
                </span>
                <span className="dp-chip">
                  <MdVerified size={14} /> Producto original
                </span>
              </div>

              {/* Delivery */}
              <div className="dp-delivery-card">
                <MdLocalShipping size={18} className="dp-delivery-icon" />
                <div>
                  <span className="dp-delivery-label">Entrega estimada</span>
                  <span className="dp-delivery-range">
                    {fechaActualFormateada} — {fechaFuturaFormateada}
                  </span>
                </div>
              </div>

              {/* Stock indicator */}
              <div className="dp-stock-row">
                <span className={`dp-stock-dot dp-stock-dot--${stockStatus}`} />
                <span className="dp-stock-text">
                  {stockStatus === "out"
                    ? "Sin stock"
                    : stockStatus === "low"
                      ? `¡Solo quedan ${dataProduct?.stock} pzas!`
                      : `En stock: ${dataProduct?.stock} pzas.`}
                </span>
              </div>

              {/* Quantity selector */}
              <div className="dp-qty-section">
                <label className="dp-qty-label">Cantidad</label>
                <div className="dp-qty-control">
                  <button className="dp-qty-btn" onClick={handleSubstract}>
                    −
                  </button>
                  <input
                    type="number"
                    className="dp-qty-input"
                    value={quantity}
                    onChange={handleOnChange}
                    onKeyUp={(event) => handleKeyBoard(event, dataProduct!)}
                  />
                  <button
                    className="dp-qty-btn"
                    onClick={() => handleAdd(dataProduct!.stock)}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="dp-cta-group">
                <button
                  className={`dp-btn-cart`}
                  disabled={loadingAddProduct || (dataProduct?.stock ?? 0) <= 0}
                  onClick={handleAddToCartWithAnimation}
                >
                  {loadingAddProduct ? (
                    <MdAutorenew size={20} className="dp-spinner" />
                  ) : (dataProduct?.stock ?? 0) > 0 ? (
                    <span className="dp-btn-inner">
                      <MdShoppingCart size={18} /> Añadir al carrito
                    </span>
                  ) : (
                    "No disponible"
                  )}
                </button>

                <button
                  className="dp-btn-cart"
                  disabled={dataProduct?.stock === 0}
                  onClick={handleComprarAhora}
                >
                  {dataProduct?.stock !== 0 ? (
                    <span className="dp-btn-inner">Comprar Ahora</span>
                  ) : (
                    "No disponible"
                  )}
                </button>

                <button
                  className="dp-btn-fav"
                  disabled={loadingFavorite}
                  onClick={() => handleAddFavorites(dataProduct!)}
                >
                  {loadingFavorite ? (
                    <MdAutorenew size={18} className="dp-spinner" />
                  ) : (
                    <span className="dp-btn-inner">
                      <MdFavorite size={18} /> Guardar en favoritos
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* ── SPECS + VIDEO ROW ── */}
          <div className="dp-bottom-row">
            <div className="dp-specs-card">
              <h4 className="dp-specs-title">Especificaciones técnicas</h4>
              {(() => {
                try {
                  if (!dataProduct?.caracteristicas)
                    return (
                      <p className="dp-specs-empty">
                        Sin especificaciones disponibles.
                      </p>
                    );
                  const caracteristicas =
                    typeof dataProduct.caracteristicas === "string"
                      ? JSON.parse(dataProduct.caracteristicas)
                      : dataProduct.caracteristicas;
                  if (
                    !Array.isArray(caracteristicas) ||
                    caracteristicas.length === 0
                  )
                    return (
                      <p className="dp-specs-empty">
                        Sin especificaciones disponibles.
                      </p>
                    );

                  return (
                    <div className="dp-specs-table">
                      {caracteristicas.map((item: any, i: number) => (
                        <div
                          key={i}
                          className={`dp-spec-row ${i % 2 === 0 ? "dp-spec-row--even" : ""}`}
                        >
                          <span className="dp-spec-key">{item.prop}</span>
                          <span className="dp-spec-val">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  );
                } catch {
                  return null;
                }
              })()}
            </div>

            {idProduct?.toString() === "14" && (
              <div className="dp-video-card">
                <h4 className="dp-specs-title">Video del producto</h4>
                <div className="dp-video-wrapper">
                  <ReactPlayer
                    src="https://www.tiktok.com/@edson.hdez0/video/7567524415173381396"
                    width="100%"
                    height="100%"
                    controls
                    autoPlay
                  />
                </div>
              </div>
            )}
          </div>

          {/* ── REVIEWS SECTION ── */}
          <div className="dp-reviews-section">
            <h3 className="dp-reviews-title">Opiniones de los clientes</h3>
            
            {/* Resumen de opiniones */}
            <div className="dp-reviews-summary">
              {/* Columna Izquierda: Métricas */}
              <div className="dp-summary-left">
                <div className="dp-rating-average-box">
                  <span className="dp-rating-num">{(dataProduct?.averageRating || 0).toFixed(1)}</span>
                  <Rating
                    value={dataProduct?.averageRating || 0}
                    readOnly
                    size="large"
                    precision={0.5}
                    sx={{ color: "#BB3D4B", my: 1 }}
                  />
                  <span className="dp-total-reviews-text">
                    {(dataProduct?.reviewsCount || dataProduct?.reviews?.length || 0).toLocaleString()} opiniones de clientes
                  </span>
                </div>

                <div className="dp-star-bars">
                  {dataProduct?.starPercentages &&
                    dataProduct.starPercentages.map((rr) => (
                      <div className="dp-star-bar-row" key={rr.id}>
                        <span className="dp-star-num-label">{rr.rating} ★</span>
                        <div className="dp-bar-bg">
                          <div
                            className="dp-bar-fill"
                            style={{ width: `${rr.percentage}%` }}
                          />
                        </div>
                        <span className="dp-bar-percent">{rr.percentage}%</span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Columna Derecha: Llamado a escribir opinión */}
              <div className="dp-summary-right">
                <div className="dp-write-review-box">
                  <h4 className="dp-write-title">¿Deseas compartir tu experiencia?</h4>
                  <p className="dp-write-text">Cuéntanos qué te pareció este producto para ayudar a otros clientes a tomar mejores decisiones.</p>
                  <button
                    className="dp-btn-write-opinion"
                    onClick={() =>
                      onRouterLink(
                        `/write-review?idProduct=${dataProduct?.idProduct}&image_url=${
                          dataProduct?.imageUrl &&
                          Array.isArray(dataProduct?.imageUrl) &&
                          dataProduct?.imageUrl.length > 0
                            ? dataProduct?.imageUrl[0]
                            : dataProduct?.imageUrl
                        }&description=${encodeURIComponent(dataProduct?.description || dataProduct?.name || "")}`
                      )
                    }
                  >
                    Escribir mi opinión
                  </button>
                </div>
              </div>
            </div>

            {/* Listado de comentarios */}
            <div className="dp-reviews-list">
              <div className="dp-reviews-list-header">
                <span className="dp-comments-count">
                  {totalReviews.toLocaleString()} comentarios
                </span>
                
                <div className="dp-reviews-sorter">
                  <label className="dp-sort-label">Ordenar por:</label>
                  <select
                    value={reviewsOrder}
                    className="dp-sort-select"
                    onChange={(e) => {
                      const sort = e.target.value;
                      setReviewsOrder(sort);
                      setReviewsPage(1);
                      writeListViewSession(
                        detailsReviewsSessionKey(String(idProduct)),
                        { page: 1, sort },
                      );
                    }}
                  >
                    <option value="1">Más recientes</option>
                    <option value="2">Calificación alta</option>
                    <option value="3">Calificación baja</option>
                  </select>
                </div>
              </div>

              <hr className="dp-divider" />

              <PaginationSection
                count={totalReviewsPages}
                page={reviewsPage}
                onChange={(_, value) => {
                  setReviewsPage(value);
                  writeListViewSession(
                    detailsReviewsSessionKey(String(idProduct)),
                    { page: value, sort: reviewsOrder },
                  );
                }}
                anchorId={DETAILS_REVIEWS_ANCHOR}
              >
              {currentReviews.length > 0 ? (
                <div className="dp-comments-container">
                  {currentReviews.map((review: any) => (
                    <div className="dp-review-item-row" key={Number(review.idReview)}>
                      <div className="dp-reviewer-meta">
                        <div className="dp-reviewer-avatar">
                          {review.reviewerName ? review.reviewerName.charAt(0).toUpperCase() : "U"}
                        </div>
                        <div className="dp-reviewer-details">
                          <span className="dp-reviewer-name">{review.reviewerName || "Usuario anónimo"}</span>
                          <div className="dp-reviewer-stars-row">
                            <Rating
                              value={review.rating}
                              readOnly
                              size="small"
                              precision={0.5}
                              sx={{ color: "#BB3D4B" }}
                            />
                            <span className="dp-review-date-str">
                              {new Date(review.date).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="dp-review-body">
                        <span className="dp-review-item-title">{review.title}</span>
                        <p className="dp-review-item-desc">{review.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dp-no-reviews-box">
                  <Alert severity="info" sx={{ borderRadius: "8px" }}>
                    Este producto aún no tiene opiniones. ¡Sé el primero en calificarlo!
                  </Alert>
                </div>
              )}
              </PaginationSection>
            </div>
          </div>
        </div>
      )}

      {/* ── LIGHTBOX MODAL ── */}
      <Modal
        open={openModal}
        onClose={() => setOpenModal(false)}
        sx={{ zIndex: 9999 }}
      >
        <Box className="dp-modal-box">
          <button
            className="dp-modal-close"
            onClick={() => setOpenModal(false)}
          >
            <MdClose size={22} />
          </button>
          <div className="dp-modal-grid">
            <div className="dp-modal-main-img">
              <img src={changeImg} alt="Ampliada" />
            </div>
            <div className="dp-modal-thumbs">
              {dataProduct?.imageUrl?.map((img: string, i: number) => (
                <div
                  key={i}
                  className={`dp-modal-thumb ${img === changeImg ? "dp-modal-thumb--active" : ""}`}
                  onClick={() => setChangeImg(img)}
                >
                  <img src={img} loading="lazy" alt={`Imagen ${i + 1}`} />
                </div>
              ))}
            </div>
          </div>
        </Box>
      </Modal>
    </div>
  );
};

export default DetailsProduct;
