import ProductI from "../interfaces/products/product.interface";

export const DIGITAL_SHIPPING_METHOD = "digital";

/** Sufijo en claves de grupo de /opciones-entrega para licencias. Ej: `null-1-digital` */
export const DIGITAL_DELIVERY_GROUP_SUFFIX = "-digital";

export type LicenseLikeProduct = Pick<ProductI, "licenseType">;

/** Producto de licencia digital (Windows / Office / Antivirus). */
export function isDigitalLicenseProduct(
  product: LicenseLikeProduct | null | undefined,
): boolean {
  const licenseType = product?.licenseType;
  return (
    licenseType === "windows" ||
    licenseType === "antivirus" ||
    licenseType === "office"
  );
}

export function isDigitalOnlyGroup(
  products: LicenseLikeProduct[] | null | undefined,
): boolean {
  if (!products?.length) return false;
  return products.every(isDigitalLicenseProduct);
}

export function groupHasDigitalLicense(
  products: LicenseLikeProduct[] | null | undefined,
): boolean {
  if (!products?.length) return false;
  return products.some(isDigitalLicenseProduct);
}

export function isDigitalShippingMethod(
  method: string | null | undefined,
): boolean {
  return String(method || "").toLowerCase() === DIGITAL_SHIPPING_METHOD;
}

export function isDigitalDeliveryGroupKey(groupKey: string): boolean {
  return groupKey.endsWith(DIGITAL_DELIVERY_GROUP_SUFFIX);
}

/**
 * Enmascara un correo dejando visibles solo fragmentos.
 * Ej: juan.perez@gmail.com → ju***@gm***.com
 */
export function maskEmail(email: string | null | undefined): string {
  const value = String(email || "").trim().toLowerCase();
  const at = value.indexOf("@");
  if (at <= 0 || at === value.length - 1) {
    return "tu***@***.com";
  }

  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  const domainName = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : "";

  const maskPart = (part: string, visible = 2) => {
    if (!part) return "***";
    if (part.length <= visible) return `${part[0]}***`;
    return `${part.slice(0, visible)}***`;
  };

  return `${maskPart(local)}@${maskPart(domainName)}${tld || ".com"}`;
}
