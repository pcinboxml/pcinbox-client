export const ACCOUNT_SECTION_TITLE = "Mi cuenta";

export const ACCOUNT_NAV_LINKS = [
  { path: "/perfil", label: "Mi perfil" },
  { path: "/cambiar-contrasena", label: "Cambiar contraseña" },
  { path: "/ordenes", label: "Carrito" },
  { path: "/historial-de-compras", label: "Mis compras" },
  { path: "/reservas/mantenimiento", label: "Reservar mantenimiento" },
  { path: "/reservas/historial", label: "Historial de reservas" },
  { path: "/arma-tu-pc-gamer", label: "Arma tu PC" },
] as const;

export type AccountNavLink = (typeof ACCOUNT_NAV_LINKS)[number];

/** Oculta “Cambiar contraseña” para cuentas Google. */
export function getAccountNavLinks(options?: {
  isGoogle?: boolean;
}): AccountNavLink[] {
  if (!options?.isGoogle) return [...ACCOUNT_NAV_LINKS];
  return ACCOUNT_NAV_LINKS.filter((link) => link.path !== "/cambiar-contrasena");
}

export const ACCOUNT_LOGOUT_LABEL = "Cerrar Sesión";

export const ACCOUNT_PREFETCH_PATHS = [
  ...ACCOUNT_NAV_LINKS.map((link) => link.path),
  "/favorites",
] as const;
