import ProductI from "../interfaces/products/product.interface";

type ProductRatingFields = Pick<
  ProductI,
  "reviewsCount" | "averageRating" | "rating" | "starCounts" | "starPercentages"
>;

export function getReviewsCount(
  product: ProductRatingFields | null | undefined,
): number {
  return Number(product?.reviewsCount ?? 0);
}

export function getAverageRating(
  product: ProductRatingFields | null | undefined,
): number {
  if (product?.averageRating !== undefined) {
    return Number(product.averageRating);
  }
  return Number(product?.rating ?? 0);
}

export function getStarCount(
  product: ProductRatingFields | null | undefined,
  star: number,
): number {
  if (product?.starCounts) {
    return Number(product.starCounts[String(star)] ?? 0);
  }

  const match = product?.starPercentages?.find((entry) => entry.rating === star);
  return Number(match?.count ?? 0);
}

export function getStarPercentage(
  product: ProductRatingFields | null | undefined,
  star: number,
): number {
  const match = product?.starPercentages?.find((entry) => entry.rating === star);
  return Number(match?.percentage ?? 0);
}

export function getRatingProgressEntries(
  product: ProductRatingFields | null | undefined,
) {
  if (product?.starPercentages?.length) {
    return product.starPercentages.map((entry) => ({
      id: entry.id,
      rating: entry.rating,
      count: entry.count,
      percentage: entry.percentage,
    }));
  }

  return [5, 4, 3, 2, 1].map((rating) => ({
    id: rating,
    rating,
    count: getStarCount(product, rating),
    percentage: getStarPercentage(product, rating),
  }));
}
