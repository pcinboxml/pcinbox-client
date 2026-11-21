/** Coincide con `.mobile-navbar` en navbarResponsive.css (max-width: 1200px). */
export const CART_COMPACT_MAX_WIDTH = 1200;

export const CART_OPEN_EVENT = "pcinbox:cart-open";

export function isCartCompactViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    window.innerWidth <= CART_COMPACT_MAX_WIDTH
  );
}

/** Abre el ModalCart montado en el navbar (cualquier entry point). */
export function requestOpenCart(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CART_OPEN_EVENT));
}
