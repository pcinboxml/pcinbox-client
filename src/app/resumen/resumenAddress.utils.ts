import { AddressI } from "@/app/interfaces/address/address.interface";
import { getSucursalPickupLabel } from "@/app/utils/checkoutProviders";
import { shippingMethodNeedsAddress } from "@/app/utils/checkoutPurchase";

function normalizePart(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** Huella de contenido para detectar la misma dirección con distinto id. */
export function addressContentKey(address: AddressI): string {
  return [
    address.street,
    address.noExt,
    address.noInt,
    address.cologne,
    address.city,
    address.state,
    address.postalCode,
    address.country,
  ]
    .map(normalizePart)
    .join("|");
}

export function formatAddressLine(address: AddressI): string {
  const street = [address.street, address.noExt ? `#${address.noExt}` : null]
    .filter(Boolean)
    .join(" ");
  const interior = address.noInt ? `Int. ${address.noInt}` : null;
  const colonia = address.cologne ? `Col. ${address.cologne}` : null;
  const cityLine = [address.city, address.state, address.postalCode]
    .filter(Boolean)
    .join(", ");
  return [street, interior, colonia, cityLine, address.country]
    .filter(Boolean)
    .join(" · ");
}

export type ResumenDeliveryEntry = {
  /** Clave estable para React / dedupe. */
  key: string;
  shippingMethod: string;
  methodLabel: string;
  /** Solo para envíos a domicilio. */
  address: AddressI | null;
  kind: "pickup" | "home" | "digital";
};

type PurchaseLike = {
  shipping_method?: string | null;
  idAddress?: number | null;
};

/** Etiqueta de método de entrega para el panel de resumen. */
export function formatResumenShippingMethodLabel(method: string): string {
  const normalized = String(method ?? "")
    .trim()
    .toLowerCase();
  if (normalized === "sucursal") return getSucursalPickupLabel();
  if (normalized === "envioleon") {
    return "Envío personalizado por parte de PCinBOX";
  }
  if (normalized === "paqueteexpress") return "Paquete Express";
  if (normalized === "estafeta") return "Estafeta";
  if (normalized === "digital") return "Entrega digital";
  return method ? String(method) : "Entrega";
}

function mergePurchaseSources(
  dataPurchase?: Record<string, PurchaseLike> | null,
  deliveryGroups?: Record<string, PurchaseLike> | null,
): Map<string, PurchaseLike> {
  const merged = new Map<string, PurchaseLike>();

  const ingest = (source?: Record<string, PurchaseLike> | null) => {
    if (!source) return;
    for (const [groupKey, entry] of Object.entries(source)) {
      if (!entry) continue;
      const prev = merged.get(groupKey);
      merged.set(groupKey, {
        shipping_method:
          entry.shipping_method ?? prev?.shipping_method ?? null,
        idAddress:
          entry.idAddress !== undefined && entry.idAddress !== null
            ? entry.idAddress
            : (prev?.idAddress ?? null),
      });
    }
  };

  // Preferir dataPurchase (cotización) sobre draft.
  ingest(deliveryGroups);
  ingest(dataPurchase);

  return merged;
}

/**
 * Destinos de entrega para el panel de resumen:
 * - sin domicilio → recolección PCinBOX-León
 * - con domicilio → método (personalizado / paquetería) + dirección
 * Deduplica por método + contenido de dirección.
 */
export function collectResumenDeliveryEntries(params: {
  dataPurchase?: Record<string, PurchaseLike> | null;
  deliveryGroups?: Record<string, PurchaseLike> | null;
  addresses: AddressI[];
  /** Si true, no crea entradas home incompletas (p. ej. mientras carga /address). */
  waitForAddresses?: boolean;
}): ResumenDeliveryEntry[] {
  const { dataPurchase, deliveryGroups, addresses, waitForAddresses } = params;
  const merged = mergePurchaseSources(dataPurchase, deliveryGroups);
  const byKey = new Map<string, ResumenDeliveryEntry>();

  for (const entry of merged.values()) {
    const method = String(entry?.shipping_method ?? "").trim();
    if (!method) continue;

    const normalized = method.toLowerCase();
    const methodLabel = formatResumenShippingMethodLabel(method);

    if (normalized === "sucursal") {
      const key = "pickup:sucursal";
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          shippingMethod: method,
          methodLabel,
          address: null,
          kind: "pickup",
        });
      }
      continue;
    }

    if (normalized === "digital") {
      const key = "digital:digital";
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          shippingMethod: method,
          methodLabel,
          address: null,
          kind: "digital",
        });
      }
      continue;
    }

    if (!shippingMethodNeedsAddress(method)) continue;

    const id = Number(entry?.idAddress);
    const found =
      Number.isFinite(id) && id > 0
        ? addresses.find((a) => Number(a.idAddress) === id)
        : undefined;

    if (!found) {
      // Evitar falso "pendiente" mientras hidratan domicilios tras F5.
      if (waitForAddresses && Number.isFinite(id) && id > 0) continue;

      const key = `home:${normalized}:missing:${Number.isFinite(id) && id > 0 ? id : "none"}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          shippingMethod: method,
          methodLabel,
          address: null,
          kind: "home",
        });
      }
      continue;
    }

    const content = addressContentKey(found);
    const key = `home:${normalized}:${content}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        shippingMethod: method,
        methodLabel,
        address: found,
        kind: "home",
      });
    }
  }

  // Orden: domicilios primero, luego recolección, luego digital.
  const list = Array.from(byKey.values());
  const rank = (e: ResumenDeliveryEntry) =>
    e.kind === "home" ? 0 : e.kind === "pickup" ? 1 : 2;
  list.sort((a, b) => rank(a) - rank(b));
  return list;
}

/**
 * @deprecated Preferir collectResumenDeliveryEntries.
 * Direcciones de envío únicas desde dataPurchase / deliveryGroups.
 */
export function collectUniqueShippingAddresses(params: {
  dataPurchase?: Record<string, { idAddress?: number | null }> | null;
  deliveryGroups?: Record<string, { idAddress?: number | null }> | null;
  addresses: AddressI[];
}): AddressI[] {
  return collectResumenDeliveryEntries(params)
    .map((e) => e.address)
    .filter((a): a is AddressI => Boolean(a));
}
