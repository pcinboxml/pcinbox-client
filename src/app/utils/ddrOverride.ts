/** Productos donde el usuario ya aceptó continuar pese a alerta DDR. */
const acceptedProductIds = new Set<string>();

export function markDdrOverrideAccepted(idProduct: unknown) {
  const key = String(idProduct ?? "").trim();
  if (key) acceptedProductIds.add(key);
}

export function hasDdrOverrideAccepted(idProduct: unknown): boolean {
  return acceptedProductIds.has(String(idProduct ?? "").trim());
}

export function clearDdrOverrideAccepted(idProduct?: unknown) {
  if (idProduct == null) {
    acceptedProductIds.clear();
    return;
  }
  acceptedProductIds.delete(String(idProduct).trim());
}
