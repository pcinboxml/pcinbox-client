import disposableDomains from "disposable-email-domains";
import wildcardDomains from "disposable-email-domains/wildcard";

const DISPOSABLE_SET = new Set(
  disposableDomains.map((d) => String(d).toLowerCase()),
);

const WILDCARD_SET = new Set(
  wildcardDomains.map((d) => String(d).toLowerCase()),
);

export const DISPOSABLE_EMAIL_MESSAGE =
  "No aceptamos correos temporales. Usa un correo permanente (Gmail, Outlook, etc.).";

export function extractEmailDomain(email: string): string | null {
  const normalized = String(email || "")
    .trim()
    .toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at <= 0 || at === normalized.length - 1) return null;
  const domain = normalized.slice(at + 1).replace(/\.+$/, "");
  return domain || null;
}

/** Dominios temporales/disposable (lista + wildcards del paquete). */
export function isDisposableEmail(email: string): boolean {
  const domain = extractEmailDomain(email);
  if (!domain) return false;

  if (DISPOSABLE_SET.has(domain)) return true;
  if (WILDCARD_SET.has(domain)) return true;

  for (const wildcard of WILDCARD_SET) {
    if (domain.endsWith(`.${wildcard}`)) return true;
  }

  return false;
}
