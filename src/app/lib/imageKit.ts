/** Agrega transformación ImageKit sin romper URLs que ya tienen query params. */
export function appendImageKitTransform(
  url: string,
  transform: string,
): string {
  if (!url || !url.includes("ik.imagekit.io")) return url;
  if (/[?&]tr=/.test(url)) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}tr=${transform}`;
}

export function imageKitEnv(): "local" | "prod" {
  const label = process.env.NEXT_PUBLIC_NODE_ENV;
  return label === "local" || label === "qa" ? "local" : "prod";
}

export function getPrincipalBannerUrls(): string[] {
  return [1, 2, 3, 4, 5].map(
    (n) =>
      `https://ik.imagekit.io/pcinboxkit/${imageKitEnv()}/carrusel-principal/banner_prin_0${n}.png`,
  );
}
