"use client";

import { Rating, Alert } from "@mui/material";
import { useEffect, useState } from "react";
import useWriteReview from "./useWriteReview";
import styles from "./write-review.module.css";

const WriteReview = () => {
  const { setDataAddReview, handleAddReview, loadingAddReview, dataAddReview } =
    useWriteReview();
  const [fullName, setFullName] = useState<string>("");
  const [idProduct, setIdProduct] = useState("");
  const [image_url, setImageUrl] = useState<string>("");
  const [description, setDescription] = useState<string>("");

  useEffect(() => {
    const name = localStorage.getItem("name") ?? "";
    const lastname = localStorage.getItem("lastname") ?? "";
    if (name || lastname) setFullName(`${name} ${lastname}`.trim());

    const urlParams = new URLSearchParams(window.location.search);
    const idProductParam = urlParams.get("idProduct");
    const imageUrl = urlParams.get("image_url");
    const descrip = urlParams.get("description");

    if (idProductParam) {
      setIdProduct(idProductParam);
      setDataAddReview((prev) => ({ ...prev, idProduct: idProductParam }));
    }
    if (imageUrl) setImageUrl(imageUrl);
    if (descrip) setDescription(descrip);
  }, []);

  const initials = fullName
    ? fullName.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()
    : "?";

  const ratingLabels: Record<number, string> = {
    1: "Muy malo",
    2: "Malo",
    3: "Regular",
    4: "Bueno",
    5: "¡Excelente!",
  };

  if (!idProduct) {
    return (
      <div className={styles.emptyState}>
        <Alert severity="info">
          Contenido no disponible, inténtelo de nuevo.
        </Alert>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>

        {/* ══════════════════════════════════════════
            PANEL IZQUIERDO en desktop / HEADER en móvil
        ══════════════════════════════════════════ */}
        <div className={styles.cardHeader}>
          <div>
            <p className={styles.headerEyebrow}>Tu opinión importa</p>
            <h1 className={styles.headerTitle}>Escribe tu&nbsp;reseña</h1>
            <p className={styles.headerSubtitle}>
              Ayuda a otros compradores con tu experiencia
            </p>
          </div>

          {/* Preview del producto — en desktop va en el panel izq */}
          <div className={styles.productPreview}>
            {image_url && (
              <div className={styles.productImgWrap}>
                <img
                  src={image_url}
                  alt={description}
                  className={styles.productImg}
                  loading="lazy"
                />
              </div>
            )}
            <p className={styles.productDescription}>{description}</p>
          </div>
        </div>

        {/* ══════════════════════════════════════════
            PANEL DERECHO en desktop / BODY en móvil
        ══════════════════════════════════════════ */}
        <div className={styles.cardBody}>

          {/* Rating */}
          <div className={styles.ratingBlock}>
            <span className={styles.fieldLabel}>Calificación del producto</span>
            <Rating
              size="large"
              sx={{
                color: "#bb3d4b",
                "& .MuiRating-iconEmpty": { color: "#ddd" },
                fontSize: "2.2rem",
              }}
              value={dataAddReview.rating}
              onChange={(_e: React.SyntheticEvent, value: number | null) => {
                if (value !== null)
                  setDataAddReview((prev) => ({ ...prev, rating: value }));
              }}
            />
            {dataAddReview.rating > 0 && (
              <span className={styles.ratingHint}>
                {ratingLabels[dataAddReview.rating]}
              </span>
            )}
          </div>

          <hr className={styles.divider} />

          {/* Título */}
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>Título de tu opinión</label>
            <input
              type="text"
              className={styles.fieldInput}
              placeholder="Ej: Excelente rendimiento y precio"
              value={dataAddReview.title}
              onChange={(e) =>
                setDataAddReview((prev) => ({ ...prev, title: e.target.value }))
              }
            />
          </div>

          {/* Opinión */}
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>Tu opinión detallada</label>
            <textarea
              className={styles.fieldTextarea}
              placeholder="Cuéntanos tu experiencia con este producto..."
              value={dataAddReview.message}
              onChange={(e) =>
                setDataAddReview((prev) => ({ ...prev, message: e.target.value }))
              }
            />
          </div>

          {/* Autor */}
          <div className={styles.authorRow}>
            <div className={styles.authorAvatar}>{initials}</div>
            <p className={styles.authorText}>
              Se publicará como{" "}
              <span className={styles.authorName}>{fullName || "Anónimo"}</span>
            </p>
          </div>

          {/* Botón */}
          <button
            disabled={loadingAddReview}
            onClick={handleAddReview}
            className={styles.submitBtn}
          >
            {loadingAddReview ? (
              <>
                <span className={styles.spinner} />
                Enviando...
              </>
            ) : (
              <>
                <svg
                  width="16" height="16" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor"
                  strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                Enviar mi opinión
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WriteReview;
