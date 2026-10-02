export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_NODE_ENV === "local") {
    return "http://localhost:3000";
  }
  if (process.env.NEXT_PUBLIC_NODE_ENV === "qa") {
    return "https://client-qa.pcinbox.com.mx";
  }

  return "https://www.pcinbox.com.mx";
}

export function getProductUrl(idProduct: string | number): string {
  return `${getSiteUrl()}/detailsProduct/${idProduct}`;
}

export function getCategoryUrl(categoryId: string | number): string {
  return `${getSiteUrl()}/result-search-category?categoryId=${categoryId}`;
}

export function getShareProductUrl(idProduct: string | number): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/detailsProduct/${idProduct}`;
  }

  return getProductUrl(idProduct);
}
