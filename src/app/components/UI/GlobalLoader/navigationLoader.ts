/** Incrementos de loader por navegación programática (onRouterLink). */
let pendingNavigationBumps = 0;

export function markNavigationLoaderStart(): void {
  pendingNavigationBumps += 1;
}

/** Al completar un cambio de ruta, consume un bump si existía. */
export function consumeNavigationLoaderBump(): boolean {
  if (pendingNavigationBumps <= 0) return false;
  pendingNavigationBumps -= 1;
  return true;
}

export function resetNavigationLoaderBumps(): void {
  pendingNavigationBumps = 0;
}
