/** Ruta canónica de opiniones: sección en ficha de producto. */
export function getProductReviewsPath(idProduct: number | string): string {
  return `/detailsProduct/${idProduct}#opiniones`;
}
