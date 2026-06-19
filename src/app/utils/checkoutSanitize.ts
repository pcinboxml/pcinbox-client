import ProductI from "../interfaces/products/product.interface";
import { DataPurchaseEntry } from "./checkoutPurchase";

const ALLOWED_SHIPPING_METHODS = new Set([
  "sucursal",
  "envioLeon",
  "paqueteexpress",
  "estafeta",
]);

const ALLOWED_PAY_METHODS = new Set([
  "mercadopago",
  "openpay",
  "tarjeta_debito_credito",
  "transferencia",
  "efectivo_al_recoger",
  "tarjeta_al_recoger",
  "efectivo",
]);

/** Solo selección de entrega — sin montos editables por el cliente. */
export type StoredDataPurchaseEntry = {
  shipping_method: string;
  idAddress: number | null;
  seguroEnvio: boolean;
};

export type StoredPaymentSelection = {
  id?: number;
  name?: string;
};

export type StoredProgressPay2 = {
  dataPurchase: Record<string, StoredDataPurchaseEntry>;
  pay: StoredPaymentSelection;
  meta?: { storeIdDico?: number };
};

export type CartLineRef = {
  idProduct: string;
  quantity: number;
  storeId?: number | string | null;
  providerId?: string | null;
};

export type BuyNowRef = {
  idProduct: string;
  quantity: number;
  storeId?: number | string | null;
};

export function sanitizeDataPurchaseEntry(
  raw: unknown,
): StoredDataPurchaseEntry | null {
  if (!raw || typeof raw !== "object") return null;

  const entry = raw as Record<string, unknown>;
  const shipping_method = String(entry.shipping_method || "").trim();

  if (!ALLOWED_SHIPPING_METHODS.has(shipping_method)) return null;

  const rawAddress = entry.idAddress;
  const idAddress =
    rawAddress == null || rawAddress === "" || Number(rawAddress) === 0
      ? null
      : Number(rawAddress);

  const seguroEnvio =
    entry.seguroEnvio === true ||
    entry.seguroEnvio === "true" ||
    entry.seguroEnvio === "si";

  return {
    shipping_method,
    idAddress: Number.isFinite(idAddress) ? idAddress : null,
    seguroEnvio,
  };
}

export function sanitizeDataPurchase(
  raw: unknown,
): Record<string, StoredDataPurchaseEntry> {
  if (!raw || typeof raw !== "object") return {};

  const result: Record<string, StoredDataPurchaseEntry> = {};

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const sanitized = sanitizeDataPurchaseEntry(value);
    if (sanitized) result[key] = sanitized;
  }

  return result;
}

export function sanitizePaymentSelection(raw: unknown): StoredPaymentSelection {
  if (!raw || typeof raw !== "object") return {};

  const pay = raw as Record<string, unknown>;
  const name = pay.name != null ? String(pay.name).trim() : undefined;

  return {
    id: pay.id != null && pay.id !== "" ? Number(pay.id) : undefined,
    name: name && ALLOWED_PAY_METHODS.has(name) ? name : name,
  };
}

export function sanitizeProgressPay2(raw: unknown): StoredProgressPay2 {
  const base =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const meta =
    base.meta && typeof base.meta === "object"
      ? (base.meta as Record<string, unknown>)
      : {};

  return {
    dataPurchase: sanitizeDataPurchase(base.dataPurchase),
    pay: sanitizePaymentSelection(base.pay),
    meta: {
      storeIdDico:
        meta.storeIdDico != null ? Number(meta.storeIdDico) : undefined,
    },
  };
}

/** Convierte selección almacenada al payload esperado por la pasarela (sin montos de envío). */
export function toApiDataPurchase(
  stored: Record<string, StoredDataPurchaseEntry>,
): Record<string, DataPurchaseEntry> {
  const result: Record<string, DataPurchaseEntry> = {};

  for (const [key, entry] of Object.entries(stored)) {
    result[key] = {
      shipping_method: entry.shipping_method,
      idAddress: entry.idAddress,
      seguroEnvio: entry.seguroEnvio,
      costoSeguroEnvio: entry.seguroEnvio ? 1 : 0,
    };
  }

  return result;
}

export function toCartLineRefs(products: ProductI[]): CartLineRef[] {
  return (products || []).map((product) => ({
    idProduct: String(product.idProduct),
    quantity: Number(product.quantity) || 1,
    storeId: product.storeId ?? null,
    providerId:
      product.providerId != null ? String(product.providerId) : null,
  }));
}

export function toBuyNowRef(product: ProductI): BuyNowRef {
  return {
    idProduct: String(product.idProduct),
    quantity: Number(product.quantity) || 1,
    storeId: product.storeId ?? null,
  };
}

export function isBuyNowRef(value: unknown): value is BuyNowRef {
  return (
    !!value &&
    typeof value === "object" &&
    "idProduct" in value &&
    !("price" in value)
  );
}

export function parseBuyNowRef(raw: unknown): BuyNowRef | null {
  if (!raw || typeof raw !== "object") return null;

  const value = raw as Record<string, unknown>;
  const idProduct = value.idProduct;

  if (idProduct == null || idProduct === "") return null;

  return {
    idProduct: String(idProduct),
    quantity: Number(value.quantity) || 1,
    storeId:
      typeof value.storeId === "string" || typeof value.storeId === "number"
        ? value.storeId
        : null,
  };
}
