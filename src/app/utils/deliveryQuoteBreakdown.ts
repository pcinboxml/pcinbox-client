import { AddressI } from "../interfaces/address/address.interface";
import ProductI from "../interfaces/products/product.interface";
import { getAuthProfile, getAuthToken } from "./authStorage";
import { resolveProductBranchLabel } from "./branchDisplay";
import { deliveryGroupKeyFromProduct } from "./checkoutValidation";
import {
  calculateCarrierInsuranceForGroup,
  calculateCarrierShippingForGroup,
} from "./techsmartGabineteShipping";

export type DeliveryQuoteLine = {
  groupKey: string;
  groupLabel: string;
  shippingMethod: string;
  shippingMethodLabel: string;
  shippingCost: number;
  insuranceRequired: boolean | null;
  insuranceCost: number;
  addressLabel: string | null;
};

export type DeliveryQuoteBreakdown = {
  lines: DeliveryQuoteLine[];
  productsSubtotal: number;
  shippingTotal: number;
  insuranceTotal: number;
  grandTotal: number;
};

export function getSessionEmailFromToken(): string {
  try {
    const token =
      typeof localStorage !== "undefined"
        ? getAuthToken()
        : null;
    if (token) {
      const payloadBase64 = token.split(".")[1];
      const decodedPayload = atob(payloadBase64);
      const payload = JSON.parse(decodedPayload);
      if (payload?.email) return String(payload.email);
    }
  } catch {
    /* ignore */
  }
  if (typeof localStorage !== "undefined") {
    return getAuthProfile().email || "";
  }
  return "";
}

let assemblyAuthorizedCache: { email: string; authorized: boolean } | null =
  null;

/** Cotización assembly: consulta server (sin password en bundle). */
export async function refreshAssemblyAuthorizedStatus(): Promise<boolean> {
  const currentEmail = getSessionEmailFromToken().trim().toLowerCase();
  if (!currentEmail) {
    assemblyAuthorizedCache = null;
    return false;
  }
  if (
    assemblyAuthorizedCache &&
    assemblyAuthorizedCache.email === currentEmail
  ) {
    return assemblyAuthorizedCache.authorized;
  }
  try {
    const resp = await fetch(
      `/api/assembly/status?email=${encodeURIComponent(currentEmail)}`,
      { method: "GET", credentials: "same-origin" },
    );
    if (!resp.ok) return false;
    const json = await resp.json();
    const authorized = Boolean(json?.authorized);
    assemblyAuthorizedCache = { email: currentEmail, authorized };
    return authorized;
  } catch {
    return false;
  }
}

/** Sync: usa cache de `refreshAssemblyAuthorizedStatus`. */
export function canGenerateAssemblyAuthorizedQuote(): boolean {
  const currentEmail = getSessionEmailFromToken().trim().toLowerCase();
  if (!currentEmail || !assemblyAuthorizedCache) return false;
  return (
    assemblyAuthorizedCache.email === currentEmail &&
    assemblyAuthorizedCache.authorized
  );
}

export function formatShippingMethodLabelForQuote(method?: string | null): string {
  const normalized = String(method ?? "").trim().toLowerCase();
  switch (normalized) {
    case "sucursal":
      return "Recoger en sucursal (PCinBOX-León)";
    case "envioleon":
      return "Envío personalizado por parte de PCinBOX";
    case "paqueteexpress":
      return "Paquete Express";
    case "estafeta":
      return "Estafeta";
    case "digital":
      return "Entrega digital";
    default:
      return method?.trim() || "Sin método";
  }
}

/** Misma dirección que el modal “Ver ubicación” de PCinBOX-León. */
export const PCINBOX_LEON_PICKUP_ADDRESS =
  "Blvd. Juan Alonso de Torres Pte. No. 1917 Local 1 Colonia Unión Comunitaria de León C.P 37239 Ciudad de León, Guanajuato, México";


export function formatAddressLabelForQuote(
  address?: AddressI | null,
): string | null {
  if (!address) return null;
  const street = [address.street, address.noExt, address.noInt]
    .filter(Boolean)
    .join(" ");
  const locality = [address.cologne, address.city, address.state, address.postalCode]
    .filter(Boolean)
    .join(", ");
  const parts = [street, locality].filter(Boolean);
  return parts.length ? parts.join(" — ") : null;
}

export function buildDeliveryQuoteBreakdown(params: {
  products: ProductI[];
  optionEnvio: Record<string, string>;
  seguroEnvio: Record<string, { required?: string; costo?: number }>;
  addressByStore: Record<string, number>;
  costoEnvioProductByZone: Record<string, number>;
  addresses: AddressI[] | null | undefined;
}): DeliveryQuoteBreakdown {
  const {
    products,
    optionEnvio,
    seguroEnvio,
    addressByStore,
    costoEnvioProductByZone,
    addresses,
  } = params;

  const groups = new Map<string, ProductI[]>();
  for (const product of products) {
    const key = deliveryGroupKeyFromProduct(product);
    const list = groups.get(key) ?? [];
    list.push(product);
    groups.set(key, list);
  }

  const lines: DeliveryQuoteLine[] = [];
  let productsSubtotal = 0;

  for (const product of products) {
    productsSubtotal +=
      Number(product.price ?? 0) * Number(product.quantity ?? 1);
  }

  for (const [groupKey, groupProducts] of groups.entries()) {
    const shippingMethod = optionEnvio[groupKey] || "";
    let shippingCost = Number(costoEnvioProductByZone[groupKey] ?? 0);

    if (shippingMethod === "paqueteexpress" || shippingMethod === "estafeta") {
      shippingCost = calculateCarrierShippingForGroup(
        groupProducts,
        shippingMethod,
      );
    } else if (shippingMethod === "sucursal" || shippingMethod === "digital") {
      shippingCost = 0;
    }

    const seguro = seguroEnvio[groupKey];
    const insuranceRequired =
      seguro?.required === "si"
        ? true
        : seguro?.required === "no"
          ? false
          : null;
    let insuranceCost = 0;
    if (insuranceRequired === true) {
      insuranceCost =
        Number(seguro?.costo) > 0
          ? Number(seguro.costo)
          : calculateCarrierInsuranceForGroup(groupProducts);
    }

    const addressId = addressByStore[groupKey];
    const needsCustomerAddress =
      shippingMethod === "paqueteexpress" ||
      shippingMethod === "estafeta" ||
      shippingMethod === "envioLeon";
    const address =
      addressId != null && Number(addressId) !== 0
        ? addresses?.find((item) => Number(item.idAddress) === Number(addressId))
        : null;

    const first = groupProducts[0];
    const groupLabel =
      resolveProductBranchLabel(first) ||
      first?.name ||
      `Grupo ${groupKey}`;

    let addressLabel: string | null = null;
    if (shippingMethod === "sucursal") {
      addressLabel = PCINBOX_LEON_PICKUP_ADDRESS;
    } else if (needsCustomerAddress) {
      addressLabel = formatAddressLabelForQuote(address ?? null);
    }

    lines.push({
      groupKey,
      groupLabel,
      shippingMethod,
      shippingMethodLabel: formatShippingMethodLabelForQuote(shippingMethod),
      shippingCost,
      insuranceRequired,
      insuranceCost,
      addressLabel,
    });
  }

  const shippingTotal = lines.reduce((sum, line) => sum + line.shippingCost, 0);
  const insuranceTotal = lines.reduce(
    (sum, line) => sum + line.insuranceCost,
    0,
  );
  const round2 = (value: number) =>
    Math.round((value + Number.EPSILON) * 100) / 100;

  return {
    lines,
    productsSubtotal: round2(productsSubtotal),
    shippingTotal: round2(shippingTotal),
    insuranceTotal: round2(insuranceTotal),
    grandTotal: round2(productsSubtotal + shippingTotal + insuranceTotal),
  };
}
