"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import useAddToCart from "@/app/hooks/useAddToCart";
import { MdArrowBackIosNew, MdArrowForwardIos } from "react-icons/md";

const useCard = () => {
  const { addToCart, isAdding } = useAddToCart();

  const ratingProgress = [
    { id: 1, rating: 5 },
    { id: 2, rating: 4 },
    { id: 3, rating: 3 },
    { id: 4, rating: 2 },
    { id: 5, rating: 1 },
  ];

  const handleAddProductCart = async (product: ProductI) => {
    await addToCart(product, { quantity: 1, quantityMode: "increment" });
  };

  const calcPorcentaje = (
    product: ProductI,
    progressRating: { rating: number },
  ) => {
    const reviews = product?.reviews ?? [];
    const totalReviews = reviews.length;
    const ratingCount = reviews.filter(
      (r) => r.rating === progressRating.rating,
    ).length;
    const percentage =
      totalReviews > 0 ? (ratingCount / totalReviews) * 100 : 0;

    return {
      percentage,
      rating: progressRating.rating,
    };
  };

  const CustomPrevArrow = (props: any) => {
    const { className, style, onClick } = props;
    return (
      <div
        className={className}
        onClick={onClick}
        style={{
          ...style,
          left: 5,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MdArrowBackIosNew size={20} color="var(--app-brand)" />
      </div>
    );
  };

  const CustomNextArrow = (props: any) => {
    const { className, style, onClick } = props;
    return (
      <div
        className={className}
        onClick={onClick}
        style={{
          ...style,
          right: 5,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MdArrowForwardIos size={20} color="var(--app-brand)" />
      </div>
    );
  };

  return {
    handleAddProductCart,
    calcPorcentaje,
    CustomPrevArrow,
    CustomNextArrow,
    isAdding,
    ratingProgress,
  };
};

export default useCard;
