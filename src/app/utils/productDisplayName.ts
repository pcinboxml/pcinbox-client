/** Suaviza nombres de catálogo que vienen casi todo en MAYÚSCULAS. */
export function formatProductDisplayName(name?: string | null): string {
  const trimmed = String(name ?? "").trim();
  if (!trimmed) return "Producto";

  const letters = trimmed.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
  if (!letters) return trimmed;

  const upperCount = [...letters].filter(
    (ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase(),
  ).length;
  if (upperCount / letters.length < 0.72) return trimmed;

  return trimmed
    .toLowerCase()
    .replace(/(^|[\s(/\-.,])([\p{L}])/gu, (_m, sep: string, ch: string) => {
      return `${sep}${ch.toUpperCase()}`;
    });
}
