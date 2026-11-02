import type { IconType } from "react-icons";
import {
  MdBuild,
  MdHistory,
  MdLock,
  MdMemory,
  MdPerson,
  MdShoppingBag,
  MdShoppingCart,
} from "react-icons/md";

/** Íconos del menú Mi cuenta (desktop + drawer móvil). */
export const ACCOUNT_NAV_ICONS: Record<string, IconType> = {
  "/perfil": MdPerson,
  "/cambiar-contrasena": MdLock,
  "/ordenes": MdShoppingCart,
  "/historial-de-compras": MdShoppingBag,
  "/reservas/mantenimiento": MdBuild,
  "/reservas/historial": MdHistory,
  "/arma-tu-pc-gamer": MdMemory,
};

type AccountNavIconProps = {
  path: string;
  size?: number;
  color?: string;
};

export function AccountNavIcon({
  path,
  size = 18,
  color = "var(--app-brand)",
}: AccountNavIconProps) {
  const Icon = ACCOUNT_NAV_ICONS[path];
  if (!Icon) return null;
  return <Icon size={size} color={color} aria-hidden />;
}
