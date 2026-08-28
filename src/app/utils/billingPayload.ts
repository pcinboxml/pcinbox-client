/** Prisma `billing.codePostal` es String — enviar siempre como texto de 5 dígitos. */
export function billingPostalCodeForApi(codePostal: unknown): string {
  return String(codePostal ?? "")
    .replace(/\D/g, "")
    .slice(0, 5);
}
