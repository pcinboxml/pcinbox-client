// hooks/useProtectedRoute.ts
"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";

const guestOnlyRoutes = ["/register", "/forgotpassword"];

/** Rutas exactas que requieren sesión */
const protectedExactRoutes = [
  "/perfil",
  "/cambiar-contrasena",
  "/configUser",
  "/mis-pedidos",
  "/historial-de-compras",
  "/mis-compras",
  "/favorites",
  "/confirma-productos",
  "/opciones-entrega",
  "/forma-de-pago",
  "/resumen",
];

/** Prefijos de rutas dinámicas que requieren sesión */
const protectedRoutePrefixes = [
  "/detalles-pedido/",
  "/reservas/",
];

function isProtectedPath(pathname: string): boolean {
  if (protectedExactRoutes.includes(pathname)) return true;
  return protectedRoutePrefixes.some((prefix) => pathname.startsWith(prefix));
}

export default function useProtectedRoute() {
  const router = useRouter();
  const pathname = usePathname();
  const { hasToken } = useTheContext();

  useEffect(() => {
    const token = localStorage.getItem("token") || hasToken;
    const isGuestOnlyRoute = guestOnlyRoutes.includes(pathname);
    const needsAuth = isProtectedPath(pathname);

    if (token) {
      if (isGuestOnlyRoute) {
        router.replace("/principal");
      }
    } else if (needsAuth) {
      router.replace("/principal");
    }
  }, [pathname, router, hasToken]);
}
