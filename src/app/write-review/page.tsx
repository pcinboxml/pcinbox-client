"use client";

import EmptyState from "../components/emptyState/EmptyState";
import { Rating } from "@mui/material";
import { useEffect, useState, type SyntheticEvent } from "react";
import useWriteReview from "./useWriteReview";
import { MdAutorenew } from "react-icons/md";
import styles from "./write-review.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import useAuthGuard from "../hooks/useAuthGuard";
import { getAuthProfile } from "../utils/authStorage";
import AccountLoading from "../components/authGuard/AccountLoading";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";
import {
  FieldError,
  invalidFieldClass,
} from "../utils/formFieldValidation";

function readReviewQuery() {
  if (typeof window === "undefined") {
    return { idProduct: "", image_url: "", description: "" };
  }
  const urlParams = new URLSearchParams(window.location.search);
  return {
    idProduct: urlParams.get("idProduct") ?? "",
    image_url: urlParams.get("image_url") ?? "",
    description: urlParams.get("description") ?? "",
  };
}

const WriteReview = () => {
  const { isAuthenticated } = useAuthGuard();
  const { setDataAddReview, handleAddReview, loadingAddReview, dataAddReview, fieldErrors, setFieldErrors } =
    useWriteReview();
  const [fullName, setFullName] = useState<string>("");
  const initialQuery = readReviewQuery();
  const [idProduct, setIdProduct] = useState(initialQuery.idProduct);
  const [image_url, setImageUrl] = useState(initialQuery.image_url);
  const [description, setDescription] = useState(initialQuery.description);

  useEffect(() => {
    if (isAuthenticated !== true) return;

    const profile = getAuthProfile();
    const name = profile.name ?? "";
    const lastname = profile.lastname ?? "";

    if (name || lastname) {
      setFullName(`${name} ${lastname}`.trim());
    }

    const query = readReviewQuery();
    if (query.idProduct) {
      setIdProduct(query.idProduct);
      setDataAddReview((prev) => ({ ...prev, idProduct: query.idProduct }));
    }
    if (query.image_url) setImageUrl(query.image_url);
    if (query.description) setDescription(query.description);
  }, [isAuthenticated, setDataAddReview]);

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return (
      <div className={styles.page}>
        <AccountAuthRequired />
      </div>
    );
  }

  return idProduct ? (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h6 className={styles.headerEyebrow}>Tu opinión nos importa</h6>
            <h1 className={styles.headerTitle}>Escribe una reseña</h1>
          </div>

          <div className={styles.productPreview}>
            <div className={styles.productImgWrap}>
              <ImgWithFallback
                src={image_url}
                alt=""
                width={200}
                height={200}
                className={styles.productImg}
                loading="lazy"
              />
            </div>
            <p className={styles.productDescription}>{description}</p>
          </div>
        </div>

        <div className={styles.cardBody}>
          <div
            className={`${styles.ratingBlock} ${fieldErrors.rating ? "app-field-invalid rounded-xl p-2" : ""}`}
            id="review-rating"
            tabIndex={-1}
          >
            <label className={styles.ratingHint}>
              Califica el producto
            </label>
            <Rating
              size="large"
              sx={{ color: "var(--app-brand)" }}
              value={dataAddReview.rating}
              onChange={(_e: SyntheticEvent, value: number | null) => {
                if (value) {
                  setDataAddReview((prev) => ({ ...prev, rating: value }));
                  setFieldErrors((prev) => {
                    if (!prev.rating) return prev;
                    const next = { ...prev };
                    delete next.rating;
                    return next;
                  });
                }
              }}
            />
            <FieldError id="review-rating-error" message={fieldErrors.rating} />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="review-title">
              Título de tu opinión
            </label>
            <input
              id="review-title"
              type="text"
              className={`${styles.fieldInput} ${invalidFieldClass(Boolean(fieldErrors.title))}`}
              value={dataAddReview.title}
              placeholder="Ej. Excelente producto, muy recomendado"
              onChange={(event) => {
                setDataAddReview((prev) => ({
                  ...prev,
                  title: event.target.value,
                }));
                setFieldErrors((prev) => {
                  if (!prev.title) return prev;
                  const next = { ...prev };
                  delete next.title;
                  return next;
                });
              }}
              aria-invalid={Boolean(fieldErrors.title) || undefined}
              aria-describedby={
                fieldErrors.title ? "review-title-error" : undefined
              }
            />
            <FieldError id="review-title-error" message={fieldErrors.title} />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="review-message">
              Tu opinión detallada
            </label>
            <textarea
              id="review-message"
              className={`${styles.fieldTextarea} ${invalidFieldClass(Boolean(fieldErrors.message))}`}
              value={dataAddReview.message}
              placeholder="Escribe aquí tu experiencia completa con el producto..."
              onChange={(event) => {
                setDataAddReview((prev) => ({
                  ...prev,
                  message: event.target.value,
                }));
                setFieldErrors((prev) => {
                  if (!prev.message) return prev;
                  const next = { ...prev };
                  delete next.message;
                  return next;
                });
              }}
              aria-invalid={Boolean(fieldErrors.message) || undefined}
              aria-describedby={
                fieldErrors.message ? "review-message-error" : undefined
              }
            />
            <FieldError
              id="review-message-error"
              message={fieldErrors.message}
            />
          </div>

          <div className={styles.authorRow}>
            <div className={styles.authorAvatar}>
              {fullName.charAt(0).toUpperCase()}
            </div>
            <p className={styles.authorText}>
              Publicando como <span className={styles.authorName}>{fullName}</span>
            </p>
          </div>

          <button
            disabled={loadingAddReview}
            onClick={handleAddReview}
            className={styles.submitBtn}
          >
            {loadingAddReview ? (
              <MdAutorenew size={20} className={styles.spinner} />
            ) : (
              "Enviar reseña pública"
            )}
          </button>
        </div>
      </div>
    </div>
  ) : (
    <div className={styles.page}>
      <EmptyState
        title="Producto no encontrado"
        description="No se encontró información del producto para escribir una reseña."
        icon="products"
      />
    </div>
  );
};

export default WriteReview;
