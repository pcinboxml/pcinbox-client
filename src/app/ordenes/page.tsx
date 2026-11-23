"use client";

import { useEffect } from "react";
import useService from "../services/useService";
import { requestOpenCart } from "../utils/cartUiEvents";

/**
 * /ordenes ya no es una página de carrito.
 * Links viejos abren el carrito (modal/sidebar) y van a principal.
 */
export default function OrdenesRedirectPage() {
  const { onRouterLink } = useService();

  useEffect(() => {
    requestOpenCart();
    onRouterLink("/principal");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only
  }, []);

  return null;
}
