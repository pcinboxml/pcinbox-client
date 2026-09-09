/** Etiqueta de fecha según el estatus de envío del producto. */
export function shipStatusChangedAtLabel(status?: string | null): string {
  switch (String(status || "").trim().toLowerCase()) {
    case "entregado":
    case "completada":
    case "completado":
      return "Fecha de entrega";
    case "enviado":
      return "Fecha de envío";
    case "cancelado":
      return "Fecha de cancelación";
    case "disponible":
      return "Fecha de disponibilidad";
    case "procesando":
      return "Fecha de preparación";
    default:
      return "Fecha de actualización";
  }
}

export function formatShipStatusChangedAt(
  value?: string | Date | null,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Máximo statusChangedAt de una lista de productos/ventas. */
export function maxStatusChangedAt(
  items: Array<{ statusChangedAt?: string | Date | null } | null | undefined>,
): string | null {
  const timestamps = items
    .map((item) => item?.statusChangedAt)
    .filter(Boolean)
    .map((value) => new Date(String(value)).getTime())
    .filter((value) => !Number.isNaN(value));

  if (timestamps.length === 0) return null;
  return new Date(Math.max(...timestamps)).toISOString();
}
