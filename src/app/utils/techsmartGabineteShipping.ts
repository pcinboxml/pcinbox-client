import ProductI from "../interfaces/products/product.interface";
import { TECHSMART_PROVIDER_ID } from "./checkoutProviders";

export const TARIFAS_PAQUETE_EXPRESS = [
  { max: 5, price: 303 },
  { max: 10, price: 329 },
  { max: 15, price: 396 },
] as const;

export const ESTAFETA_SHIPPING_PRICE = 178;
export const INSURANCE_RATE_PER_1000 = 17.4;

type ProductLike = Partial<ProductI> & {
  nameCategoria?: string | null;
};

export function isTechSmartGabineteProduct(product: ProductLike): boolean {
  if (Number(product.providerId) !== TECHSMART_PROVIDER_ID) {
    return false;
  }

  const categoryName = String(product.nameCategoria || "").toLowerCase();
  if (categoryName.includes("gabinete")) {
    return true;
  }

  const haystack = `${product.name || ""} ${product.sku || ""} ${product.description || ""}`.toLowerCase();
  return haystack.includes("gabinete");
}

export function splitProductsByTechSmartGabinete<T extends ProductLike>(
  products: T[],
): { gabineteUnits: T[]; otherProducts: T[] } {
  const gabineteUnits: T[] = [];
  const otherProducts: T[] = [];

  for (const product of products) {
    if (!isTechSmartGabineteProduct(product)) {
      otherProducts.push(product);
      continue;
    }

    const quantity = Math.max(1, Number(product.quantity || 1));
    for (let unitIndex = 0; unitIndex < quantity; unitIndex += 1) {
      gabineteUnits.push({ ...product, quantity: 1 });
    }
  }

  return { gabineteUnits, otherProducts };
}

export function countTechSmartGabineteUnits(products: ProductLike[]): number {
  return splitProductsByTechSmartGabinete(products).gabineteUnits.length;
}

export function groupHasTechSmartGabinetes(products: ProductLike[]): boolean {
  return countTechSmartGabineteUnits(products) > 0;
}

const CARRIER_SHIPPING_METHODS = new Set(["paqueteexpress", "estafeta"]);

function techSmartGroupUsesCarrierShipping(
  dataPurchase?: Record<
    string,
    { shipping_method?: string; seguroEnvio?: boolean }
  > | null,
): boolean {
  if (!dataPurchase) {
    return false;
  }

  return Object.entries(dataPurchase).some(([groupKey, entry]) => {
    const providerId = Number(String(groupKey).split("-").pop());
    if (providerId !== TECHSMART_PROVIDER_ID) return false;
    return CARRIER_SHIPPING_METHODS.has(String(entry?.shipping_method ?? ""));
  });
}

export type TechSmartGabineteShippingNotice = {
  gabineteCount: number;
  usesCarrierShipping: boolean;
};

/** Aviso en checkout/resumen: al menos 1 gabinete TechSmart (puede haber más productos). */
export function resolveTechSmartGabineteShippingNotice(
  products: ProductLike[],
  dataPurchase?: Record<
    string,
    { shipping_method?: string; seguroEnvio?: boolean }
  > | null,
  options?: { requireCarrierShipping?: boolean },
): TechSmartGabineteShippingNotice | null {
  const gabineteCount = countTechSmartGabineteUnits(products);
  if (gabineteCount === 0) {
    return null;
  }

  const usesCarrierShipping = techSmartGroupUsesCarrierShipping(dataPurchase);

  if (options?.requireCarrierShipping && !usesCarrierShipping) {
    return null;
  }

  return { gabineteCount, usesCarrierShipping };
}

function calcPaqueteExpressShipping(products: ProductLike[]): number {
  let totalVolWeight = 0;

  for (const product of products) {
    const volWeight =
      (Number(product.largo || 0) *
        Number(product.width || 0) *
        Number(product.height || 0)) /
      5000;
    totalVolWeight +=
      Number(volWeight.toFixed(2)) * Math.max(1, Number(product.quantity || 1));
  }

  const tarifa = TARIFAS_PAQUETE_EXPRESS.find((t) => totalVolWeight <= t.max);
  if (tarifa) {
    return tarifa.price;
  }
  if (totalVolWeight > 15) {
    return 396;
  }
  return 0;
}

function sumInsuranceForProducts(
  products: ProductLike[],
  ratePer1000 = INSURANCE_RATE_PER_1000,
): number {
  const subtotal = products.reduce(
    (sum, product) =>
      sum + Number(product.price || 0) * Math.max(1, Number(product.quantity || 1)),
    0,
  );

  if (subtotal < 1) {
    return 0;
  }

  return Math.ceil(subtotal / 1000) * ratePer1000;
}

/** Envío carrier: cada gabinete TechSmart = 1 guía; el resto del grupo comparte 1 envío. */
export function calculateCarrierShippingForGroup(
  products: ProductLike[],
  shippingMethod: string,
): number {
  if (shippingMethod === "estafeta") {
    const { gabineteUnits, otherProducts } =
      splitProductsByTechSmartGabinete(products);
    return (
      gabineteUnits.length * ESTAFETA_SHIPPING_PRICE +
      (otherProducts.length > 0 ? ESTAFETA_SHIPPING_PRICE : 0)
    );
  }

  if (shippingMethod === "paqueteexpress") {
    const { gabineteUnits, otherProducts } =
      splitProductsByTechSmartGabinete(products);

    let shipping = 0;
    for (const unit of gabineteUnits) {
      shipping += calcPaqueteExpressShipping([unit]);
    }
    if (otherProducts.length > 0) {
      shipping += calcPaqueteExpressShipping(otherProducts);
    }
    return shipping;
  }

  return 0;
}

/** Seguro: cada gabinete por unidad; tarjetas y demás productos en un solo bloque. */
export function calculateCarrierInsuranceForGroup(
  products: ProductLike[],
): number {
  const { gabineteUnits, otherProducts } =
    splitProductsByTechSmartGabinete(products);

  let insurance = 0;
  for (const unit of gabineteUnits) {
    insurance += sumInsuranceForProducts([unit]);
  }
  if (otherProducts.length > 0) {
    insurance += sumInsuranceForProducts(otherProducts);
  }
  return insurance;
}

type DimensionProductLike = ProductLike & {
  largo?: number | string | null;
  width?: number | string | null;
  height?: number | string | null;
};

function calcVolumetricWeightKg(products: DimensionProductLike[]): number {
  let totalVolWeight = 0;

  for (const product of products) {
    const volWeight =
      (Number(product.largo || 0) *
        Number(product.width || 0) *
        Number(product.height || 0)) /
      5000;
    totalVolWeight +=
      Number(volWeight.toFixed(2)) * Math.max(1, Number(product.quantity || 1));
  }

  return totalVolWeight;
}

function eachShipmentWithinKgLimit(
  products: DimensionProductLike[],
  maxKg: number,
): boolean {
  const { gabineteUnits, otherProducts } =
    splitProductsByTechSmartGabinete(products);

  const shipments: DimensionProductLike[][] = gabineteUnits.map((unit) => [unit]);
  if (otherProducts.length > 0) {
    shipments.push(otherProducts);
  }

  if (shipments.length === 0) {
    return false;
  }

  return shipments.every((shipment) => calcVolumetricWeightKg(shipment) <= maxKg);
}

export function isPaqueteExpressAvailableForGroup(
  products: DimensionProductLike[],
): boolean {
  return eachShipmentWithinKgLimit(products, 15);
}

export function isEstafetaAvailableForGroup(
  products: DimensionProductLike[],
): boolean {
  return eachShipmentWithinKgLimit(products, 5);
}

export function isCarrierMethodAvailableForProducts(
  products: DimensionProductLike[],
  method: string,
): boolean {
  if (method === "estafeta") {
    return isEstafetaAvailableForGroup(products);
  }
  if (method === "paqueteexpress") {
    return isPaqueteExpressAvailableForGroup(products);
  }
  return true;
}
