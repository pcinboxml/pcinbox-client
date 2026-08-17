"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getProductReviewsPath } from "../utils/productReviewsPath";
import { MdAutorenew } from "react-icons/md";

/**
 * Legacy `/review?idProduct=` → ficha de producto (#opiniones).
 * Las opiniones viven en detailsProduct.
 */
const ReviewsRedirectPage = () => {
  const router = useRouter();

  useEffect(() => {
    const idProduct = new URLSearchParams(window.location.search).get(
      "idProduct",
    );
    if (idProduct) {
      router.replace(getProductReviewsPath(idProduct));
      return;
    }
    router.replace("/principal");
  }, [router]);

  return (
    <div
      style={{
        minHeight: "40vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        color: "#6b7280",
      }}
    >
      <MdAutorenew size={22} className="the-spinner" />
      Redirigiendo a las opiniones del producto…
    </div>
  );
};

export default ReviewsRedirectPage;
