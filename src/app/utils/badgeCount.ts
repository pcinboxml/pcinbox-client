/** Contador compacto de badges (carrito / favoritos). */
export function formatBadgeCount(count: number | null | undefined): string {
  const n = Number(count ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  return n > 9 ? "9+" : String(Math.floor(n));
}
