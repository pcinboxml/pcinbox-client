/**
 * Evita open-redirect / phishing tras login:
 * solo rutas relativas same-origin (path local).
 */
export function sanitizeAppRelativePath(
  raw: string | null | undefined,
  fallback = "/principal",
): string {
  const value = String(raw || "").trim();
  if (!value) return fallback;

  // Bloquear URLs absolutas / protocol-relative / javascript:
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) || value.startsWith("//")) {
    return fallback;
  }

  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  if (value.includes("\\")) return fallback;

  return value;
}
