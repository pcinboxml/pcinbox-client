/** Incrementos de loader por navegación programática (onRouterLink). */
let pendingNavigationBumps = 0;

/** Inicia el loader de transición. false si ya hay uno en curso. */
export function beginNavigationLoader(): boolean {
  if (pendingNavigationBumps > 0) return false;
  pendingNavigationBumps = 1;
  return true;
}

/** Cancela el loader si la navegación no llegó a cambiar de ruta. */
export function cancelNavigationLoader(): boolean {
  if (pendingNavigationBumps <= 0) return false;
  pendingNavigationBumps = 0;
  return true;
}

/** Al completar un cambio de ruta, consume un bump si existía. */
export function consumeNavigationLoaderBump(): boolean {
  if (pendingNavigationBumps <= 0) return false;
  pendingNavigationBumps = 0;
  return true;
}

export function resetNavigationLoaderBumps(): void {
  pendingNavigationBumps = 0;
}

/** @deprecated usar beginNavigationLoader */
export function markNavigationLoaderStart(): void {
  beginNavigationLoader();
}
