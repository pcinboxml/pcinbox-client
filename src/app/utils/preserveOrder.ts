export const withPreservedOrder = (url: string): string => {
  if (typeof window === "undefined") return url;
  if (!url.startsWith("/result-search-category")) return url;
  
  const currentParams = new URLSearchParams(window.location.search);
  const order = currentParams.get("order");
  if (!order) return url;

  const separator = url.includes("?") ? "&" : "?";
  if (url.includes("order=")) return url;

  return `${url}${separator}order=${order}`;
};
