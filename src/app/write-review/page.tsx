"use client";

import { Alert, Rating } from "@mui/material";
import { useEffect, useState, type SyntheticEvent } from "react";
import useWriteReview from "./useWriteReview";
import { MdAutorenew } from "react-icons/md";
import styles from "./write-review.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { useRouter } from "next/navigation";
import { useTheContext } from "../services/globalContext";

const WriteReview = () => {
  const router = useRouter();
  const { setDataModal } = useTheContext();
  const { setDataAddReview, handleAddReview, loadingAddReview, dataAddReview } =
    useWriteReview();
  const [fullName, setFullName] = useState<string>("");
  const [idProduct, setIdProduct] = useState("");
  const [image_url, setImageUrl] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setIsAuthenticated(false);
      setDataModal({
        isOpen: true,
        type: "info",
        title: "Sesión requerida",
        message: "Debes iniciar sesión para escribir una opinión de un producto.",
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          router.push("/");
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          router.push("/");
        },
      });
      return;
    }

    const name = localStorage.getItem("name") ?? "";
    const lastname = localStorage.getItem("lastname") ?? "";

    if (name || lastname) {
      setFullName(`${name} ${lastname}`.trim());
    }

    const urlParams = new URLSearchParams(window.location.search);

    const idProduct = urlParams.get("idProduct");
    const imageUrl = urlParams.get("image_url");
    const descrip = urlParams.get("description");

    if (idProduct) {
      setIdProduct(idProduct);
      setDataAddReview((prev) => ({ ...prev, idProduct: idProduct }));
    }
    if (imageUrl) {
      setImageUrl(imageUrl);
    }
    if (descrip) {
      setDescription(descrip);
    }
  }, [router, setDataAddReview]);

  if (!isAuthenticated) {
    return null; // O un estado de carga mientras redirige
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
          <div className={styles.ratingBlock}>
            <label className={styles.ratingHint}>
              Califica el producto
            </label>
            <Rating
              size="large"
              sx={{ color: "#bb3d4b" }}
              value={dataAddReview.rating}
              onChange={(_e: SyntheticEvent, value: number | null) => {
                if (value) {
                  setDataAddReview((prev) => ({ ...prev, rating: value }));
                }
              }}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>
              Título de tu opinión
            </label>
            <input
              type="text"
              className={styles.fieldInput}
              value={dataAddReview.title}
              placeholder="Ej. Excelente producto, muy recomendado"
              onChange={(event) =>
                setDataAddReview((prev) => ({
                  ...prev,
                  title: event.target.value,
                }))
              }
            />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>
              Tu opinión detallada
            </label>
            <textarea
              className={styles.fieldTextarea}
              value={dataAddReview.message}
              placeholder="Escribe aquí tu experiencia completa con el producto..."
              onChange={(event) =>
                setDataAddReview((prev) => ({
                  ...prev,
                  message: event.target.value,
                }))
              }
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
            disabled={loadingAddReview || !dataAddReview.title || !dataAddReview.message || dataAddReview.rating === 0}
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
      <div className={styles.emptyState}>
        <Alert severity="warning">No se encontró información del producto.</Alert>
      </div>
    </div>
  );
};

export default WriteReview;
