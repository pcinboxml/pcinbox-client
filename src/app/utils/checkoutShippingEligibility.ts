import ProductI from "../interfaces/products/product.interface";
import { deliveryGroupKeyFromProduct } from "./checkoutValidation";
import {
  supportsCourierShipping,
  supportsPcinboxCustomShipping,
} from "./checkoutDeliveryHelpers";
import {
  isEstafetaAvailableForGroup,
  isPaqueteExpressAvailableForGroup,
} from "./techsmartGabineteShipping";

export type CarrierShippingMethod = "paqueteexpress" | "estafeta";

export type InvalidShippingSelection = {
  groupKey: string;
  method: string;
  /** Si aplica: otro carrier; `"sucursal"` fuerza retiro en tienda. */
  suggestedMethod: CarrierShippingMethod | "sucursal" | null;
};

export function isCarrierShippingMethod(
  method: string | null | undefined,
): method is CarrierShippingMethod {
  return method === "paqueteexpress" || method === "estafeta";
}

export function isCarrierMethodAvailableForGroup(
  products: ProductI[],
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

export function suggestCarrierFallbackMethod(
  products: ProductI[],
  currentMethod: string,
): CarrierShippingMethod | null {
  if (currentMethod === "estafeta" && !isEstafetaAvailableForGroup(products)) {
    if (isPaqueteExpressAvailableForGroup(products)) {
      return "paqueteexpress";
    }
    return null;
  }

  if (
    currentMethod === "paqueteexpress" &&
    !isPaqueteExpressAvailableForGroup(products)
  ) {
    return null;
  }

  return null;
}

export function groupProductsByDeliveryKey(
  products: ProductI[],
): Record<string, ProductI[]> {
  const groups: Record<string, ProductI[]> = {};

  for (const product of products) {
    const key = deliveryGroupKeyFromProduct(product);
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(product);
  }

  return groups;
}

function groupProviderId(products: ProductI[]): number | null {
  const raw = products[0]?.providerId;
  if (raw == null || raw === "") return null;
  const id = Number(raw);
  return Number.isFinite(id) ? id : null;
}

export function findInvalidShippingSelections(
  products: ProductI[],
  selections: Record<string, string>,
): InvalidShippingSelection[] {
  if (!products.length || !Object.keys(selections).length) {
    return [];
  }

  const groups = groupProductsByDeliveryKey(products);
  const invalid: InvalidShippingSelection[] = [];

  for (const [groupKey, method] of Object.entries(selections)) {
    if (!method) {
      continue;
    }

    const groupProducts = groups[groupKey];
    if (!groupProducts?.length) {
      continue;
    }

    const providerId = groupProviderId(groupProducts);

    // Couriers solo para proveedores habilitados (hoy: Dicotech). TechSmart → sucursal.
    if (isCarrierShippingMethod(method) && !supportsCourierShipping(providerId)) {
      invalid.push({
        groupKey,
        method,
        suggestedMethod: "sucursal",
      });
      continue;
    }

    // Envío personalizado PCinbox solo provider 1.
    if (method === "envioLeon" && !supportsPcinboxCustomShipping(providerId)) {
      invalid.push({
        groupKey,
        method,
        suggestedMethod: "sucursal",
      });
      continue;
    }

    if (!isCarrierShippingMethod(method)) {
      continue;
    }

    if (isCarrierMethodAvailableForGroup(groupProducts, method)) {
      continue;
    }

    invalid.push({
      groupKey,
      method,
      suggestedMethod: suggestCarrierFallbackMethod(groupProducts, method),
    });
  }

  return invalid;
}

export type ShippingMethodAdjustment = {
  nextSelections: Record<string, string>;
  changed: boolean;
  autoSwitchedToPaqueteExpress: boolean;
  clearedKeys: string[];
};

/** Ajusta selecciones inválidas: Estafeta → Paquete Express si aplica; si no, limpia o sucursal. */
export function computeShippingMethodAdjustments(
  products: ProductI[],
  selections: Record<string, string>,
): ShippingMethodAdjustment {
  const invalid = findInvalidShippingSelections(products, selections);
  if (!invalid.length) {
    return {
      nextSelections: selections,
      changed: false,
      autoSwitchedToPaqueteExpress: false,
      clearedKeys: [],
    };
  }

  const nextSelections = { ...selections };
  let changed = false;
  let autoSwitchedToPaqueteExpress = false;
  const clearedKeys: string[] = [];

  for (const item of invalid) {
    if (item.suggestedMethod === "paqueteexpress") {
      if (nextSelections[item.groupKey] !== "paqueteexpress") {
        nextSelections[item.groupKey] = "paqueteexpress";
        changed = true;
        autoSwitchedToPaqueteExpress = true;
      }
      continue;
    }

    if (item.suggestedMethod === "sucursal") {
      if (nextSelections[item.groupKey] !== "sucursal") {
        nextSelections[item.groupKey] = "sucursal";
        clearedKeys.push(item.groupKey);
        changed = true;
      }
      continue;
    }

    if (nextSelections[item.groupKey]) {
      nextSelections[item.groupKey] = "";
      clearedKeys.push(item.groupKey);
      changed = true;
    }
  }

  return {
    nextSelections,
    changed,
    autoSwitchedToPaqueteExpress,
    clearedKeys,
  };
}

export function buildInvalidShippingWarningMessage(
  invalid: InvalidShippingSelection[],
): string {
  if (!invalid.length) {
    return "";
  }

  const forcedSucursal = invalid.filter(
    (item) => item.suggestedMethod === "sucursal",
  );
  if (forcedSucursal.length === invalid.length) {
    return "Algunos productos solo permiten recoger en sucursal PCinBOX. Se actualizó la opción de entrega.";
  }

  const hasEstafeta = invalid.some((item) => item.method === "estafeta");
  const allFixableToPe = invalid.every(
    (item) => item.suggestedMethod === "paqueteexpress",
  );

  if (hasEstafeta && allFixableToPe) {
    return "Estafeta ya no aplica por el peso del paquete (máx. 5 kg por guía). Se cambió automáticamente a Paquete Express.";
  }

  if (invalid.some((item) => !item.suggestedMethod)) {
    return "La forma de envío seleccionada ya no aplica por el peso o contenido del carrito. Configura de nuevo la entrega antes de pagar.";
  }

  return "Actualiza la opción de entrega para continuar con el pago.";
}
