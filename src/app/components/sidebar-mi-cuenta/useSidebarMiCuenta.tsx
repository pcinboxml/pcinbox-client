"use client";
import { usePathname } from "next/navigation";
import styles from "./sidebar-mi-cuenta.module.css";

const useSidebarMiCuenta = () => {
  const pathname = usePathname();

  const isRouteActive = (href: string) => {
    const active =
      pathname === href || pathname.startsWith(`${href}/`);
    return active ? [styles.activeA, styles.activeLi] : ["", ""];
  };

  return {
    isRouteActive,
  };
};

export default useSidebarMiCuenta;
