"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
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
  MdStore,
  MdChat,
  MdAutoAwesome,
} from "react-icons/md";
import { FaWhatsapp } from "react-icons/fa";
import useFavorites from "../../services/useFavorites";
import EmptyState from "@/app/components/emptyState/EmptyState";
import CatalogPageSkeleton from "@/app/components/skeleton/CatalogPageSkeleton";
import { Box, Modal } from "@mui/material";
import { useParams } from "next/navigation";
import ReactPlayer from "react-player";
import { useTheContext } from "@/app/services/globalContext";
import useProveedores from "@/app/services/proveedores/useProveedores";
import ProductI from "@/app/interfaces/products/product.interface";
import { getProductUrl, getShareProductUrl } from "@/app/lib/getSiteUrl";
import {
  needsBranchSelector,
  openBranchSelectorModal,
  openCartAuthRequiredModal,
} from "@/app/utils/branchSelectorModal";
import { ShareActionButton } from "@/app/components/productActionButtons/ProductActionButtons";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import ProductReviews from "./ProductReviews";
import useProductLiveSync from "@/app/hooks/useProductLiveSync";
import ProductInstallments from "./ProductInstallments";
import ProductSpecsList from "./ProductSpecsList";
import {
  getFilteredBranchStocks,
  shouldShowBranchStockTooltip,
} from "@/app/utils/branchDisplay";
import {
  DICOTECH_PROVIDER_ID,
  TECHSMART_PROVIDER_ID,
  isTechSmartBranchDisabled,
} from "@/app/utils/checkoutProviders";
import { formatProductWarrantyLabel } from "@/app/utils/productWarranty";

const DetailsProduct = () => {
  const [dataProduct, setDataProduct] = useState<ProductI | null>();
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [addedAnimation, setAddedAnimation] = useState(false);

  // ── Magnifier lens ──
  const [lensVisible, setLensVisible] = useState(false);
  const [modalLensVisible, setModalLensVisible] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 0, y: 0 }); // porcentaje 0-100
  const imgStageRef = useRef<HTMLDivElement>(null);
  const modalImgStageRef = useRef<HTMLDivElement>(null);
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
  const { setDataModal, hasToken } = useTheContext();
  const { startBuyNow } = useCheckoutSession();
  const router = useParams();
  const { idProduct: idProductParam } = router;
  const idProduct = Array.isArray(idProductParam)
    ? idProductParam[0]
    : idProductParam;
  const { handleAddFavorites, loadingFavorite } = useFavorites();

  const dateCurrent = new Date();
  const dateSend = new Date(dateCurrent);
  dateSend.setDate(dateCurrent.getDate() + 8);
  const fechaActualFormateada = dateCurrent.toLocaleDateString();
  const fechaFuturaFormateada = dateSend.toLocaleDateString();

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

  useProductLiveSync(idProduct, setDataProduct);

  useEffect(() => {
    if (dataProduct?.imageUrl) {
      setChangeImg(dataProduct.imageUrl[0]);
      setActiveImgIndex(0);
    }
  }, [dataProduct?.imageUrl]);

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

  /** Evita click-through: al cerrar, el mismo click no abre el carrito del navbar. */
  const closeGalleryModal = (
    event?: React.SyntheticEvent | Event,
  ) => {
    event?.preventDefault?.();
    if (event && "stopPropagation" in event) {
      event.stopPropagation();
    }

    const previousPointerEvents = document.body.style.pointerEvents;
    document.body.style.pointerEvents = "none";
    setOpenModal(false);
    setModalLensVisible(false);
    window.setTimeout(() => {
      document.body.style.pointerEvents = previousPointerEvents;
    }, 350);
  };

  const handleAddToCartWithAnimation = () => {
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1200);

    if (needsBranchSelector(dataProduct!)) {
      openBranchSelectorModal(setDataModal, hasToken, dataProduct!);
      return;
    }
    handleAddProductCart(dataProduct!, Number(quantity));
  };

  const handleComprarAhora = () => {
    if (needsBranchSelector(dataProduct!)) {
      openBranchSelectorModal(setDataModal, hasToken, dataProduct!, {
        comprarAhora: true,
      });
      return;
    }
    if (!hasToken) {
      openCartAuthRequiredModal(setDataModal);
      return;
    }
    startBuyNow(dataProduct!, Number(quantity));
    onRouterLink("/confirma-productos");
  };

  // ── Magnifier mouse handler ──
  const updateLensFromEvent = (
    e: React.MouseEvent<HTMLDivElement>,
    stageEl: HTMLDivElement | null,
  ) => {
    const rect = stageEl?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setLensPos({
      x: Math.min(100, Math.max(0, x)),
      y: Math.min(100, Math.max(0, y)),
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    updateLensFromEvent(e, imgStageRef.current);
  };

  const handleModalMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    updateLensFromEvent(e, modalImgStageRef.current);
  };

  const stockStatus =
    dataProduct?.stock === undefined
      ? null
      : dataProduct.stock > 10
        ? "high"
        : dataProduct.stock > 0
          ? "low"
          : "out";

  const branchStocks = dataProduct
    ? getFilteredBranchStocks(dataProduct)
    : [];
  const showBranchStockTable =
    !!dataProduct &&
    shouldShowBranchStockTooltip(dataProduct) &&
    branchStocks.length > 0;

  const warrantyLabel = dataProduct
    ? formatProductWarrantyLabel(
        dataProduct.warrantyMode,
        dataProduct.warrantyMonths,
      )
    : null;

  const providerId = Number(dataProduct?.providerId);
  const showCompatibilityAsk =
    providerId === TECHSMART_PROVIDER_ID ||
    providerId === DICOTECH_PROVIDER_ID;
  const compatibilityWhatsAppHref =
    showCompatibilityAsk && idProduct
      ? `https://wa.me/524775334127?text=${encodeURIComponent(
          `Hola, me interesa ${dataProduct?.name?.trim() || "este producto"} (${getProductUrl(idProduct)}). ¿Me ayudan a confirmar si es compatible con mi equipo?`,
        )}`
      : "";

  // useEffect(() => {
  //   fnGetServerSession(idProduct);
  // }, [idProduct]);

  return (
    <div className="dp-root">
      {dataProduct === undefined ? (
        <CatalogPageSkeleton />
      ) : dataProduct === null ? (
        <div className="dp-empty">
          <EmptyState
            title="Sin contenido disponible"
            description="No encontramos información de este producto."
            icon="products"
          />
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
                  <ImgWithFallback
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
                      <ImgWithFallback src={img} alt={`Vista ${i + 1}`} loading="lazy" />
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
                <ShareActionButton
                  onClick={() =>
                    handleShare(getShareProductUrl(dataProduct?.idProduct!))
                  }
                />
              </div>
              <div className="dp-price-block">
                <span className="dp-price">
                  {formatCurrency(Number(dataProduct?.price))}
                </span>
              </div>

              {/* Mercadopago Installments */}
              {dataProduct?.price && Number(dataProduct.price) > 0 && (
                <ProductInstallments amount={Number(dataProduct.price)} />
              )}

              {
                dataProduct?.upc && <div className="dp-trust-row">
                  <p>
                    <b>UPC</b>: {dataProduct?.upc}
                  </p>
                </div>
              }


              {/* Description */}
              {dataProduct?.description && (
                <p className="dp-description">
                  {dataProduct.description.length > 160
                    ? `${dataProduct.description.slice(0, 160)}…`
                    : dataProduct.description}
                </p>
              )}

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

              {/* Stock: tabla por sucursal (providers 2 y 3) o indicador simple */}
              {showBranchStockTable ? (
                <div className="dp-branch-stock">
                  <div className="dp-branch-stock-header">
                    <MdStore size={18} className="dp-branch-stock-icon" />
                    <span className="dp-branch-stock-title">
                      Stock por bodega
                    </span>
                  </div>
                  <table className="dp-branch-stock-table">
                    <thead>
                      <tr>
                        <th scope="col">Bodega</th>
                        <th scope="col">Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {branchStocks.map((branch) => {
                        const isDisabled =
                          Number(dataProduct!.providerId) === 2 &&
                          isTechSmartBranchDisabled(branch.rawName);
                        const hasStock = branch.stock > 0 && !isDisabled;
                        const isLow =
                          branch.stock > 0 &&
                          branch.stock <= 10 &&
                          !isDisabled;
                        const stockClass = isDisabled
                          ? "dp-branch-stock-badge--disabled"
                          : hasStock
                            ? isLow
                              ? "dp-branch-stock-badge--low"
                              : "dp-branch-stock-badge--ok"
                            : "dp-branch-stock-badge--out";

                        return (
                          <tr key={branch.id}>
                            <td>
                              <span className="dp-branch-stock-name">
                                {branch.name}
                              </span>
                              {isDisabled ? (
                                <span className="dp-branch-stock-note">
                                  Bodega no disponible
                                </span>
                              ) : null}
                            </td>
                            <td>
                              <span
                                className={`dp-branch-stock-badge ${stockClass}`}
                              >
                                {branch.stock > 0
                                  ? `${branch.stock} pzas.`
                                  : "Agotado"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="dp-stock-row">
                  <span
                    className={`dp-stock-dot dp-stock-dot--${stockStatus}`}
                  />
                  <span className="dp-stock-text">
                    {stockStatus === "out"
                      ? "Sin stock"
                      : stockStatus === "low"
                        ? `¡Solo quedan ${dataProduct?.stock} pzas!`
                        : `En stock: ${dataProduct?.stock} pzas.`}
                  </span>
                </div>
              )}

              {warrantyLabel ? (
                <div className="dp-warranty" role="status">
                  <div className="dp-warranty-main">
                    <MdVerified
                      size={22}
                      className="dp-warranty-icon"
                      aria-hidden
                    />
                    <span className="dp-warranty-label">Garantía</span>
                  </div>
                  <strong className="dp-warranty-value">{warrantyLabel}</strong>
                </div>
              ) : null}

              {showCompatibilityAsk ? (
                <section className="dp-compat-card" aria-label="Compatibilidad con tu PC">
                  <div className="dp-compat-head">
                    <MdChat size={22} className="dp-compat-icon" aria-hidden />
                    <div>
                      <h2 className="dp-compat-title">¿Es compatible con tu PC?</h2>
                      <p className="dp-compat-text">
                        Mándanos el modelo de tu equipo y te confirmamos antes de
                        comprar. El mensaje ya lleva este producto.
                      </p>
                    </div>
                  </div>
                  <a
                    className="dp-compat-btn"
                    href={compatibilityWhatsAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <FaWhatsapp size={18} aria-hidden />
                    Preguntar por WhatsApp
                  </a>
                </section>
              ) : null}

              {/* Quantity selector */}
              {Number(dataProduct?.providerId) === 1 && (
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
              )}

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

          {dataProduct?.conoceMas?.trim()
            ? (() => {
                const text = dataProduct.conoceMas.trim();
                const m = text.match(/^[\s\S]+?[.!?](?=\s|$)/);
                const lead = m ? m[0] : text;
                const rest = m ? text.slice(lead.length).trim() : "";
                return (
                  <aside className="dp-know-more-card">
                    <span className="dp-know-more-icon" aria-hidden>
                      <MdAutoAwesome size={20} />
                    </span>
                    <div className="dp-know-more-content">
                      <span className="dp-know-more-eyebrow">Conoce más</span>
                      <p className="dp-know-more-lead">{lead}</p>
                      {rest ? <p className="dp-know-more-text">{rest}</p> : null}
                    </div>
                  </aside>
                );
              })()
            : null}

          {/* ── SPECS + VIDEO ROW ── */}
          <div className="dp-bottom-row">
            <div className="dp-specs-card">
              <h4 className="dp-specs-title">Especificaciones técnicas</h4>
              {!dataProduct?.caracteristicas ? (
                <p className="dp-specs-empty">
                  Sin especificaciones disponibles.
                </p>
              ) : (
                <ProductSpecsList
                  caracteristicas={dataProduct.caracteristicas}
                  productKey={dataProduct.idProduct}
                  isPc={
                    Number(dataProduct.isPC) === 1 ||
                    Number(dataProduct.isPc) === 1
                  }
                />
              )}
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
        </div>
      )}

      {dataProduct && (
        <ProductReviews
          reviews={dataProduct.reviews}
          productId={idProduct as string}
          productName={dataProduct.name}
          productImage={dataProduct.imageUrl?.[0] || ""}
          averageRating={dataProduct.averageRating}
          starPercentages={dataProduct.starPercentages}
        />
      )}

      {/* ── LIGHTBOX MODAL ── */}
      <Modal
        open={openModal}
        onClose={(_: any, reason: any) => {
          if (reason === "backdropClick" || reason === "escapeKeyDown") {
            closeGalleryModal();
          }
        }}
        sx={{ zIndex: 9999 }}
      >
        <Box className="dp-modal-box">
          <button
            type="button"
            className="dp-modal-close"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={closeGalleryModal}
            aria-label="Cerrar galería"
          >
            <MdClose size={22} />
          </button>
          <div className="dp-modal-grid">
            <div className="dp-modal-img-wrapper">
              <div
                ref={modalImgStageRef}
                className="dp-modal-main-img"
                onMouseMove={handleModalMouseMove}
                onMouseEnter={() => setModalLensVisible(true)}
                onMouseLeave={() => setModalLensVisible(false)}
              >
                <ImgWithFallback
                  src={changeImg}
                  alt={dataProduct?.name || "Ampliada"}
                  className="dp-modal-main-img-el"
                />

                {modalLensVisible && (
                  <div
                    className="dp-lens dp-lens--modal"
                    style={{
                      left: `calc(${lensPos.x}% - 55px)`,
                      top: `calc(${lensPos.y}% - 55px)`,
                    }}
                  />
                )}

                {!modalLensVisible && (
                  <span className="dp-zoom-hint dp-zoom-hint--modal">
                    🔍 Pasa el cursor para ampliar
                  </span>
                )}

                {modalLensVisible && changeImg ? (
                  <div
                    className="dp-modal-zoom-panel"
                    style={{
                      backgroundImage: `url(${changeImg})`,
                      backgroundSize: `${ZOOM_FACTOR * 100}%`,
                      backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                    }}
                  />
                ) : null}
              </div>
            </div>

            <div className="dp-modal-thumbs">
              {dataProduct?.imageUrl?.map((img: string, i: number) => (
                <button
                  type="button"
                  key={i}
                  className={`dp-modal-thumb ${
                    img === changeImg ? "dp-modal-thumb--active" : ""
                  }`}
                  onClick={() => {
                    setChangeImg(img);
                    setActiveImgIndex(i);
                  }}
                >
                  <ImgWithFallback
                    src={img}
                    loading="lazy"
                    alt={`Imagen ${i + 1}`}
                  />
                </button>
              ))}
            </div>
          </div>
        </Box>
      </Modal>
    </div>
  );
};

export default DetailsProduct;
