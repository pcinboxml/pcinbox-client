/** Label de garantía para tienda; null = no mostrar. */
export function formatProductWarrantyLabel(
  mode?: string | null,
  months?: number | null,
): string | null {
  const m = String(mode || "")
    .trim()
    .toLowerCase();
  if (m === "none" || m === "no_aplica") return "No aplica";
  if (
    m === "service_center" ||
    m === "centro" ||
    m === "centro_servicio"
  ) {
    return "Centro de servicio";
  }
  const n =
    months != null && Number.isFinite(Number(months)) && Number(months) > 0
      ? Number(months)
      : null;
  if (n == null) return null;
  if (n >= 12 && n % 12 === 0) {
    const y = n / 12;
    return `${y} año${y === 1 ? "" : "s"}`;
  }
  return `${n} mes${n === 1 ? "" : "es"}`;
}
