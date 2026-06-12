"use client";



import { Alert, Rating } from "@mui/material";

import { Suspense, useEffect } from "react";

import { useSearchParams } from "next/navigation";

import { MdAutorenew, MdShoppingCart, MdStar } from "react-icons/md";

import useReview from "./useReview";

import useService from "../services/useService";

import PaginationSection from "../components/pagination/PaginationSection";
import { useListViewRestore } from "../components/pagination/useListViewRestore";
import { usePaginationScroll } from "../components/pagination/usePaginationScroll";

import BranchSelector from "../components/branchSelector/BranchSelector";

import { useTheContext } from "../services/globalContext";

import styles from "./reviews.module.css";

const REVIEW_ITEMS_ANCHOR = "review-items-list";



const ReviewsContent = () => {

  const {

    handleGetProduct,

    handleAddProductCart,

    handleChangeOrdenar,

    handleChangeReviewPage,

    dataProduct,

    reviews,

    reviewsLoading,

    reviewPage,
    reviewSort,
    reviewPagination,

    loadingAddProductCar,

    setDataProduct,

  } = useReview();



  const { setDataModal } = useTheContext();

  const searchParams = useSearchParams();

  const idProduct = searchParams.get("idProduct");

  const { formatCurrency, onRouterLink } = useService();

  useListViewRestore(
    idProduct ? `review:${idProduct}` : "review",
    !reviewsLoading && dataProduct != null && dataProduct !== undefined,
  );
  usePaginationScroll(
    REVIEW_ITEMS_ANCHOR,
    reviewPage,
    !reviewsLoading && dataProduct != null && dataProduct !== undefined,
  );

  useEffect(() => {

    if (idProduct) {

      setDataProduct(undefined);

      handleGetProduct(Number(idProduct));

    } else {

      setDataProduct(null);

    }

  }, [idProduct]);



  if (dataProduct === undefined) {

    return (

      <div

        className={styles.section}

        style={{

          display: "flex",

          justifyContent: "center",

          alignItems: "center",

          minHeight: "50vh",

        }}

      >

        <MdAutorenew size={50} className="the-spinner text-[#bb3d4b]" />

      </div>

    );

  }



  if (dataProduct === null) {

    return (

      <section className={styles.section}>

        <Alert severity="info" sx={{ borderRadius: "12px" }}>

          Sin contenido disponible

        </Alert>

      </section>

    );

  }



  const productImage =

    dataProduct?.imageUrl &&

    Array.isArray(dataProduct?.imageUrl) &&

    dataProduct?.imageUrl.length > 0

      ? dataProduct?.imageUrl[0]

      : dataProduct?.imageUrl;



  const totalReviews =

    reviewPagination.total ||

    dataProduct?.reviewsCount ||

    0;



  return (

    <section className={styles.section}>

      <header className={styles.pageHeader}>

        <span className={styles.pageEyebrow}>Opiniones verificadas</span>

        <h1 className={styles.pageTitle}>

          Lo que dicen nuestros clientes sobre{" "}

          <span className={styles.pageTitleAccent}>

            {dataProduct?.description || dataProduct?.name}

          </span>

        </h1>

      </header>



      <div className={styles.topLayout}>

        <div className={styles.productCard}>

          <span className={styles.productCardName}>

            {dataProduct?.description || dataProduct?.name}

          </span>



          <div className={styles.productCardBody}>

            <img
              src={productImage}
              alt={dataProduct?.name || "Producto"}
              className={styles.productCardImg}
              loading="lazy"
            />



            <div className={styles.productCardPrice}>

              <span className={styles.priceText}>

                {formatCurrency(Number(dataProduct?.price))}

              </span>

              <span className={styles.stockText}>

                Disponibles: {dataProduct?.stock.toLocaleString()} piezas

              </span>

            </div>

          </div>



          <div className={styles.addToCartCenter}>

            <button

              disabled={loadingAddProductCar || dataProduct?.stock == 0}

              onClick={() => {

                if (

                  (dataProduct?.isPC == 0 || dataProduct?.isPc == 0) &&

                  dataProduct?.product_stock!.length > 0

                ) {

                  setDataModal({

                    isOpen: true,

                    message: (

                      <div className={styles.branchSelectorWrapper}>

                        <BranchSelector productSelected={dataProduct} />

                      </div>

                    ),

                    title: "",

                    type: "success",

                    showActions: false,

                    onClose: () => {

                      setDataModal((prev) => ({ ...prev, isOpen: false }));

                    },

                    onConfirm: () => {

                      setDataModal((prev) => ({ ...prev, isOpen: false }));

                    },

                  });

                } else {

                  handleAddProductCart(dataProduct!);

                }

              }}

              className={styles.addToCartBtn}

            >

              {loadingAddProductCar ? (

                <MdAutorenew size={20} className="m-auto the-spinner" />

              ) : dataProduct?.stock == 0 ? (

                "No disponible"

              ) : (

                <div className={styles.addToCartBtnInner}>

                  Agregar al carrito

                  <MdShoppingCart size={20} color="white" />

                </div>

              )}

            </button>

          </div>

        </div>



        <div className={styles.opinionesPanel}>

          <div className={styles.ratingSummary}>

            <div className={styles.ratingHeader}>

              <span className={styles.ratingScoreBig}>

                {(dataProduct?.averageRating || 0).toFixed(1)}

              </span>

              <div className={styles.ratingHeaderMeta}>
                <Rating
                  value={dataProduct?.averageRating || 0}
                  readOnly
                  size="medium"
                  precision={0.5}
                  sx={{ color: "#BB3D4B" }}
                />
                <span className={styles.ratingHeaderCount}>
                  {totalReviews.toLocaleString()} opiniones
                </span>
              </div>

            </div>



            <span className={styles.ratingStarsLabel}>

              Calificación promedio de {(dataProduct?.averageRating || 0).toFixed(2)} estrellas

            </span>



            {dataProduct?.starPercentages &&

              dataProduct.starPercentages.map((rr) => (

                <div className={styles.ratingBarRow} key={rr.id}>

                  <div className={styles.ratingBarBg}>

                    <div

                      className={styles.ratingBarFill}

                      style={{ width: `${rr.percentage}%` }}

                    />

                  </div>

                  <span className={styles.ratingBarNumber}>{rr.rating}</span>

                  <MdStar color="#ccc" size={18} />

                  <span className={styles.ratingBarCount}>{rr.count}</span>

                </div>

              ))}

          </div>



          <div className={styles.experienciaBox}>

            <span className={styles.experienciaTitle}>

              ¿Compraste este producto?

            </span>

            <p className={styles.experienciaDesc}>
              Comparte tu experiencia y ayuda a otros compradores
            </p>

            <button

              className={styles.writeReviewBtn}

              onClick={() =>

                onRouterLink(

                  `/write-review?idProduct=${dataProduct?.idProduct}&image_url=${productImage}&description=${dataProduct?.description || dataProduct?.name}`,

                )

              }

            >

              Escribir mi opinión

            </button>

          </div>

        </div>

      </div>



      <div className={styles.listOpiniones}>

        <div className={styles.listOpinionesHeader}>

          <span className={styles.opinionesCount}>

            {totalReviews.toLocaleString()} opiniones

          </span>

          <div className={styles.ordenarWrapper}>

            <label className={styles.ordenarLabel} htmlFor="review-sort">

              Ordenar por:

            </label>

            <select

              id="review-sort"

              value={reviewSort}

              className={styles.sortSelect}

              onChange={(e) => handleChangeOrdenar(e.target.value)}

            >

              <option value="1">Más reciente</option>

              <option value="2">Más antiguo</option>

              <option value="3">Mejor calificación</option>

              <option value="4">Peor calificación</option>

            </select>

          </div>

        </div>



        <PaginationSection
          count={reviewPagination.totalPages}
          page={reviewPage}
          onChange={handleChangeReviewPage}
          anchorId={REVIEW_ITEMS_ANCHOR}
        >
        {reviewsLoading ? (

          <div className={styles.loadingReviews}>

            <MdAutorenew size={36} className="the-spinner text-[#bb3d4b]" />

          </div>

        ) : reviews && reviews.length > 0 ? (

          reviews.map((review) => (

            <article className={styles.reviewRow} key={Number(review.idReview)}>

              <div className={styles.reviewerRow}>

                <div className={styles.reviewerAvatar}>

                  {(review.reviewerName || "U").charAt(0).toUpperCase()}

                </div>

                <div className={styles.reviewerInfo}>

                  <span className={styles.reviewerName}>

                    {review.reviewerName || "Usuario"}

                  </span>

                  <Rating

                    value={review.rating}

                    readOnly

                    size="small"

                    precision={0.5}

                    sx={{ color: "#BB3D4B" }}

                  />

                  <span className={styles.reviewDate}>

                    {new Date(review.date).toLocaleString("es-MX", {

                      dateStyle: "medium",

                      timeStyle: "short",

                    })}

                  </span>

                </div>

              </div>



              <div className={styles.reviewContent}>

                {review.title ? (

                  <span className={styles.reviewTitle}>{review.title}</span>

                ) : null}

                <p className={styles.reviewDescription}>

                  {review.description || "Sin comentario adicional."}

                </p>

              </div>

            </article>

          ))

        ) : (

          <div className={styles.noReviews}>

            <p className={styles.noReviewsTitle}>Aún no hay opiniones</p>

            <p>Sé el primero en compartir tu experiencia con este producto</p>

          </div>

        )}

        </PaginationSection>

      </div>

    </section>

  );

};



const Reviews = () => (

  <Suspense

    fallback={

      <div

        className={styles.section}

        style={{

          display: "flex",

          justifyContent: "center",

          alignItems: "center",

          minHeight: "50vh",

        }}

      >

        <MdAutorenew size={50} className="the-spinner text-[#bb3d4b]" />

      </div>

    }

  >

    <ReviewsContent />

  </Suspense>

);



export default Reviews;

