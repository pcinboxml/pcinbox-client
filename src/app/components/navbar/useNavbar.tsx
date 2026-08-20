"use client";

import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { useRef, useState, useEffect } from "react";
import { usePathname } from "next/navigation";

const useNavbar = () => {
  const [navRefResponsive, setNavRefResponsive] = useState(false);
  const { requestGet } = useService();
  const navRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { hasToken, showProductsMenu, setShowProductsMenu, setDataCart } =
    useTheContext();

  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [isLoginLocked, setIsLoginLocked] = useState(false);

  useEffect(() => {
    setShowProductsMenu(false);
  }, [pathname, setShowProductsMenu]);

  const onMouseEnterSubmenu = (idSubmenu: string) => {
    setOpenSubmenu(idSubmenu);
  };

  const onMouseLeaveSubMenu = (idSubmenu: string) => {
    if (isLoginLocked) return;
    if (openSubmenu === idSubmenu) setOpenSubmenu(null);
  };

  const onMouseEnterProducts = () => {
    setShowProductsMenu(true);
  };

  const onMouseLeaveProducts = () => {
    setShowProductsMenu(false);
  };

  const handleToggleNav = () => {
    setNavRefResponsive(!navRefResponsive);
  };

  const handleDOM = (e: any) => {
    if (
      !e.target.closest("#btnHamburguer") &&
      !e.target.closest("#container-submenu-responsive")
    ) {
      setNavRefResponsive(false);
    }

    if (!e.target.closest(".navbar-secondary-right")) {
      // Ignore simulated clicks from native autofill popups
      if (e.target.tagName === "HTML" || e.target.tagName === "BODY") {
        return;
      }
      // If user is focused on the input, don't close (e.g. clicking autofill dropdown)
      const activeEl = document.activeElement;
      if (activeEl && activeEl.tagName === "INPUT" && activeEl.closest(".formLogin")) {
        return;
      }
      setOpenSubmenu(null);
      setIsLoginLocked(false);
    }
  };

  const handleGetDataCart = async () => {
    try {
      const resp = await requestGet("/cart/getCart", true);
      if (resp && resp.status == 200) {
        const data = await resp.data;
        setDataCart(data.data);
      }
      // Si falla, conservar el carrito en memoria (no fingir vacío).
    } catch {
      /* soft: badge/drawer se refrescará en el próximo intento */
    }
  };

  const handleDetectedScroll = () => {
    //const scrollY = window.scrollY;   
    // if (scrollY > 120) {
    //   if (navRef.current) {
    //     navRef.current.style.position = "fixed";
    //     navRef.current.style.zIndex = "300";
    //   }
    // } else {
    //   if (navRef.current) {
    //     navRef.current.style.position = "relative";
    //   }
    // }
  };

  const handleClickTopScroll = () => {
    import("@/app/utils/scrollUtils").then((mod) =>
      mod.requestAppScrollTop(0, { reason: "chrome", force: true }),
    );
  };

  return {
    onMouseEnterSubmenu,
    onMouseLeaveSubMenu,
    hasToken,
    openSubmenu,
    handleToggleNav,
    handleDOM,
    navRefResponsive,
    handleDetectedScroll,
    navRef,
    onMouseEnterProducts,
    onMouseLeaveProducts,
    showProductsMenu,
    setNavRefResponsive,
    setOpenSubmenu,
    handleGetDataCart,
    handleClickTopScroll,
    setIsLoginLocked,
  };
};

export default useNavbar;
