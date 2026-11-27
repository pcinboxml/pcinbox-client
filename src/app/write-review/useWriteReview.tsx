"use client";

import { useState } from "react";
import useService from "../services/useService";
import { useTheContext } from "../services/globalContext";
import { getAuthProfile } from "../utils/authStorage";
import {
  isBlankValue,
  showFieldErrors,
} from "../utils/formFieldValidation";

const useWriteReview = () => {
  const { setDataModal } = useTheContext();
  const { requestPost, onRouterLink } = useService();
  const [dataAddReview, setDataAddReview] = useState<{
    title: string;
    message: string;
    rating: number;
    idProduct?: string;
  }>({
    title: "",
    message: "",
    rating: 0,
    idProduct: "",
  });

  const [loadingAddReview, setLoadingAddReview] = useState<boolean>(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"rating" | "title" | "message", string>>
  >({});

  const handleAddReview = async () => {
    if (dataAddReview.idProduct) {
      const errors: Partial<Record<"rating" | "title" | "message", string>> = {};
      if (!dataAddReview.rating) {
        errors.rating = "Califica el producto.";
      }
      if (isBlankValue(dataAddReview.title)) {
        errors.title = "Ingresa un título.";
      }
      if (isBlankValue(dataAddReview.message)) {
        errors.message = "Escribe tu opinión.";
      }
      if (Object.keys(errors).length > 0) {
        showFieldErrors(errors, setFieldErrors, ["rating", "title", "message"], {
          rating: "review-rating",
          title: "review-title",
          message: "review-message",
        });
        return;
      }
      setFieldErrors({});

      try {
        setLoadingAddReview(true);

        const resp = await requestPost(
          {
            review: dataAddReview.message.trim(),
            productId: dataAddReview.idProduct,
            reviewerName: `${getAuthProfile().name ?? ""} ${getAuthProfile().lastname ?? ""}`.trim() || "Usuario anónimo",
            rating: dataAddReview.rating,
            title: dataAddReview.title,
          },
          "/review/addReview"
        );
        setLoadingAddReview(false);

        if (resp.status == 200) {
          setDataModal({
            isOpen: true,
            message: "Opinión registrada correctamente",
            title: "Registro de opinion",
            type: "success",
            onClose: () => {
              setDataModal((prev) => ({ ...prev, isOpen: false }));
              setDataAddReview({
                title: "",
                message: "",
                rating: 0,
              });
              onRouterLink(`/detailsProduct/${dataAddReview.idProduct}#opiniones`);
            },
            onConfirm: () => {
              {
                setDataModal((prev) => ({ ...prev, isOpen: false }));
                setDataAddReview({
                  title: "",
                  message: "",
                  rating: 0,
                });
              }
            },
          });
        }
      } catch (error) {
        setLoadingAddReview(false);
      }
    }
  };

  return {
    setDataAddReview,
    handleAddReview,
    loadingAddReview,
    dataAddReview,
    fieldErrors,
    setFieldErrors,
  };
};

export default useWriteReview;
