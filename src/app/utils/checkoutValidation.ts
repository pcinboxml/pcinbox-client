import ProductI from "../interfaces/products/product.interface";

import { CheckoutStep } from "../components/timeline/checkoutSteps";

import {

  CHECKOUT_STORAGE_KEYS,

  resetCheckoutProgressLocal,

  safeParseJson,

  syncCheckoutProductsSnapshot,

} from "./checkoutStorage";

import { DataPurchaseEntry } from "./checkoutPurchase";
import { getSanitizedDataPurchaseFromStorage } from "./checkoutPersistence";



export type DeliveryValidationIssue = {

  groupKey: string;

  label: string;

  code:

    | "missing_group"

    | "missing_method"

    | "missing_address"

    | "stale_group";

  message: string;

};



export type ProductSnapshot = {

  id: number;

  quantity: number;

  storeId: number | null;

  providerId: number | null;

};

type StoredProductSnapshotRaw = {
  id: number | string;
  quantity: number | string;
  storeId?: number | string | null;
  providerId?: number | string | null;
};

function normalizeOptionalId(value: unknown): number | null {
  if (value == null || value === "" || String(value) === "null") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}



export function getDataPurchaseFromStorage(): Record<string, DataPurchaseEntry> {
  return getSanitizedDataPurchaseFromStorage();
}



export function normalizeProductsSnapshot(

  products: ProductI[] | null | undefined,

): ProductSnapshot[] {

  return (products || []).map((p) => ({

    id: Number(p.idProduct),

    quantity: Number(p.quantity),

    storeId:

      p.storeId === null ||

      p.storeId === undefined ||

      String(p.storeId) === "null"

        ? null

        : Number(p.storeId),

    providerId:

      p.providerId === null || p.providerId === undefined

        ? null

        : Number(p.providerId),

  }));

}



/** Normaliza snapshot persistido (puede venir sin providerId de versiones anteriores). */
export function parseStoredProductsSnapshot(
  raw: StoredProductSnapshotRaw[] | ProductSnapshot[] | null | undefined,
): ProductSnapshot[] {
  if (!raw?.length) return [];

  return raw.map((sp) => ({
    id: Number(sp.id),
    quantity: Number(sp.quantity),
    storeId: normalizeOptionalId(sp.storeId),
    providerId: normalizeOptionalId(sp.providerId),
  }));
}

/** Completa providerId/storeId faltantes en snapshot viejo usando el carrito actual. */
export function hydrateStoredProductsSnapshot(
  stored: ProductSnapshot[],
  current: ProductSnapshot[],
): ProductSnapshot[] {
  if (!stored.length) return stored;

  const currentById = new Map(current.map((p) => [p.id, p]));

  return stored.map((sp) => {
    const match = currentById.get(sp.id);
    return {
      ...sp,
      storeId: sp.storeId ?? match?.storeId ?? null,
      providerId: sp.providerId ?? match?.providerId ?? null,
    };
  });
}

function snapshotKey(p: ProductSnapshot): string {
  return `${p.id}-${p.storeId ?? "null"}`;
}

export function detectCartSnapshotChanges(

  snapshot: ProductSnapshot[] | null | undefined,

  current: ProductSnapshot[],

): boolean {

  if (!snapshot?.length) return current.length > 0;



  const snapMap = new Map(snapshot.map((p) => [snapshotKey(p), p]));

  const currentKeys = new Set(current.map((p) => snapshotKey(p)));



  if (snapshot.some((sp) => !currentKeys.has(snapshotKey(sp)))) {

    return true;

  }



  return current.some((cp) => {

    const prev = snapMap.get(snapshotKey(cp));

    if (!prev) return true;

    return prev.quantity !== cp.quantity;

  });

}



export function detectNewDeliveryGroups(

  snapshot: ProductSnapshot[] | null | undefined,

  current: ProductSnapshot[],

): boolean {

  const snapGroups = new Set(

    (snapshot || []).map(

      (p) => `${p.storeId ?? "null"}-${p.providerId ?? "null"}`,

    ),

  );

  const currentGroups = new Set(

    current.map(

      (p) => `${p.storeId ?? "null"}-${p.providerId ?? "null"}`,

    ),

  );



  for (const key of currentGroups) {

    if (!snapGroups.has(key)) {

      return true;

    }

  }



  return false;

}



/**
 * Cambio que exige reconfigurar entrega/pago: solo cuando aparece un grupo
 * proveedor+sucursal que no existía al guardar el snapshot de checkout.
 * Eliminar productos o grupos no dispara esta validación.
 */
export function hasDeliveryRelevantCartChange(
  snapshot: ProductSnapshot[] | null | undefined,
  current: ProductSnapshot[],
): boolean {
  return detectNewDeliveryGroups(snapshot, current);
}

export function getDeliveryGroupKeysFromProducts(
  products: ProductSnapshot[],
): string[] {
  return [
    ...new Set(
      products.map(
        (p) => `${p.storeId ?? "null"}-${p.providerId ?? "null"}`,
      ),
    ),
  ];
}



export function invalidateDeliveryAfterCartChange(

  products: ProductI[],

): void {

  if (typeof window === "undefined") return;



  resetCheckoutProgressLocal();

  localStorage.setItem(

    CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,

    String(CheckoutStep.OPCIONES_ENTREGA),

  );

  syncCheckoutProductsSnapshot(

    products.map((p) => ({

      idProduct: p.idProduct,

      quantity: Number(p.quantity),

      storeId: p.storeId,

      providerId: p.providerId,

    })),

  );

}



export function getCheckoutStepFromStorage(): CheckoutStep {

  if (typeof window === "undefined") return CheckoutStep.CONFIRMAR_PRODUCTOS;

  const step = Number(localStorage.getItem(CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP));

  return Number.isFinite(step) ? (step as CheckoutStep) : CheckoutStep.CONFIRMAR_PRODUCTOS;

}



export function isActiveCheckoutBeyondDelivery(): boolean {

  const step = getCheckoutStepFromStorage();

  return step > CheckoutStep.OPCIONES_ENTREGA;

}


