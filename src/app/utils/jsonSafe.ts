import ProductI from "../interfaces/products/product.interface";

/** Replacer para JSON.stringify cuando la API devuelve BigInt (Prisma). */
export function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  return value;
}

export function toJsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, jsonReplacer)) as T;
}

function coerceId(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "bigint") return value.toString();
  return String(value);
}

function coerceNumber(value: unknown): number {
  if (value == null || value === "") return 0;
  if (typeof value === "bigint") return Number(value);
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function coerceOptionalNumber(value: unknown): number | undefined {
  if (value == null || value === "" || String(value) === "null") {
    return undefined;
  }
  if (typeof value === "bigint") return Number(value);
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/** Normaliza un producto de carrito/API a tipos serializables en el cliente. */
export function normalizeProductFromApi(product: ProductI): ProductI {
  return {
    ...product,
    idProduct: coerceId(product.idProduct),
    categoryId: coerceId(product.categoryId),
    providerId: coerceId(product.providerId),
    price: String(product.price ?? "0"),
    quantity: coerceNumber(product.quantity) || 1,
    stock: coerceNumber(product.stock),
    storeId: coerceOptionalNumber(product.storeId),
    lineTotal:
      product.lineTotal != null ? coerceNumber(product.lineTotal) : undefined,
    rating: coerceNumber(product.rating),
    idProductExt:
      product.idProductExt != null
        ? coerceId(product.idProductExt)
        : product.idProductExt,
    product_stock: product.product_stock?.map((row) => ({
      ...row,
      idProductStock: coerceNumber(row.idProductStock),
      branchId: coerceNumber(row.branchId),
      productId: coerceNumber(row.productId),
      stock: coerceNumber(row.stock),
      branches: row.branches
        ? {
            ...row.branches,
            idBranche: coerceNumber(row.branches.idBranche),
            providerId: coerceNumber(row.branches.providerId),
          }
        : row.branches,
    })),
    reviews: product.reviews?.map((review) => ({
      ...review,
      idReview: coerceId(review.idReview),
      productId: coerceId(review.productId),
      rating: coerceNumber(review.rating),
    })),
  };
}

export function normalizeProductsFromApi(products: ProductI[]): ProductI[] {
  return (products || []).map(normalizeProductFromApi);
}
