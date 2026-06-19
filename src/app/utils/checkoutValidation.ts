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



  if (snapGroups.size !== currentGroups.size) return true;



  for (const key of currentGroups) {

    if (!snapGroups.has(key)) return true;

  }



  for (const key of snapGroups) {

    if (!currentGroups.has(key)) return true;

  }



  return false;

}



/** Cualquier cambio que exija revisar entrega (proveedor/sucursal/producto/cantidad). */

export function hasDeliveryRelevantCartChange(

  snapshot: ProductSnapshot[] | null | undefined,

  current: ProductSnapshot[],

): boolean {

  return (

    detectCartSnapshotChanges(snapshot, current) ||

    detectNewDeliveryGroups(snapshot, current)

  );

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


