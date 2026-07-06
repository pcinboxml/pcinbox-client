"use client";

import Footer from "./components/footer/Footer";
import ModalComponent from "./components/modal/ModalComponent";
import Navbar from "./components/navbar/navbar";
import Notification from "./components/notification/Notification";
import { useTheContext } from "./services/globalContext";
import { SessionProvider } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { FaWhatsapp } from "react-icons/fa";
import useStorage from "./services/useStorage";
import useCartSync from "./hooks/useCartSync";
import useCheckoutSession from "./hooks/useCheckoutSession";
import useCheckoutBootstrap from "./hooks/useCheckoutBootstrap";
import useCatalogLiveSync from "./hooks/useCatalogLiveSync";
import useCheckoutLiveSync from "./hooks/useCheckoutLiveSync";
import useCheckoutLiveAvailability from "./hooks/useCheckoutLiveAvailability";
import { ProfilePhotoLoader } from "./hooks/useProfilePhotoSync";
import useProtectedRoute from "./middleware/protectedRoute";
import NavbarResponsive from "./components/navbarMobile/NavbarMobile";
import { useScrollRestoration } from "./services/useScrollRestauration";
import FabDock from "./components/UI/FabDock/FabDock";
import useService from "./services/useService";
import { getAuthUserId } from "./utils/authStorage";

export default function AppWrapper({
  children,
  ...props
}: {
  children: React.ReactNode;
}) {
  const [marginTop, setMarginTop] = useState("50px");

  const scrollRef = useRef<HTMLDivElement>(null);

  const pathName = usePathname();
  const { requestGet } = useService();

  const {
    totalFavorites,
    setTotalFavorites,
    dataModal,
    dataNotification,
    hasToken,
    setBuyNowProduct,
    socketPagos,
    setDataCart,
  } = useTheContext();

  const { dataCartStorege } = useStorage();
  const { syncCartOnAuth } = useCartSync();
  const { clearCartAfterPaymentConfirmed } = useCheckoutSession();
  useCheckoutBootstrap();
  useCatalogLiveSync();
  useCheckoutLiveSync();
  useCheckoutLiveAvailability();
  const lastAuthUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasToken) {
      lastAuthUserIdRef.current = null;
      return;
    }

    const userId = getAuthUserId();
    if (!userId) return;

    if (lastAuthUserIdRef.current && lastAuthUserIdRef.current !== userId) {
      setDataCart([]);
      setBuyNowProduct(null);
    }
    lastAuthUserIdRef.current = userId;

    void syncCartOnAuth();
  }, [hasToken]);

  useEffect(() => {
    if (!socketPagos.current) return;

    const handlePostPurchaseCleanup = () => {
      void clearCartAfterPaymentConfirmed();
    };

    socketPagos.current.on("removeStorageProgressPay2", handlePostPurchaseCleanup);

    return () => {
      socketPagos?.current?.off(
        "removeStorageProgressPay2",
        handlePostPurchaseCleanup,
      );
    };
  }, [socketPagos?.current, clearCartAfterPaymentConfirmed]);

  const pathname = usePathname();
  const storageKey = "scroll-/result-search-category";

  // Guardar scroll solo si estamos en la ruta
  useEffect(() => {
    if (!pathname.startsWith("/result-search-category")) return;

    const handleScroll = () => {
      if (scrollRef.current) {
        sessionStorage.setItem(
          storageKey,
          scrollRef.current.scrollTop.toString(),
        );
      }
    };

    const currentDiv = scrollRef.current;
    currentDiv?.addEventListener("scroll", handleScroll);

    return () => {
      currentDiv?.removeEventListener("scroll", handleScroll);
    };
  }, [pathname, storageKey]);

  // Restaurar scroll solo si estamos en la ruta
  // Restaurar scroll solo si estamos en la ruta
  useEffect(() => {
    if (!pathname.startsWith("/result-search-category")) return;
    if (!scrollRef.current) return;

    const savedScroll = Number(sessionStorage.getItem(storageKey)) || 0;

    const restoreScroll = () => {
      if (!scrollRef.current) return;

      const container = scrollRef.current;

      // Si el contenido tiene suficiente altura
      if (container.scrollHeight >= savedScroll) {
        container.scrollTo({ top: savedScroll, behavior: "auto" });
      } else {
        // Espera al siguiente frame y reintenta
        requestAnimationFrame(restoreScroll);
      }
    };

    restoreScroll();
  }, [pathname, storageKey]);
  useEffect(() => {
    if (!hasToken) return;

    const getTotalFavorites = async () => {
      if (!hasToken) return;
      try {
        const resp = await requestGet("/favorites/getTotalFavorites");

        if (resp?.status === 200) {
          setTotalFavorites(resp.data.data.totalFavorites);
        }
      } catch (error) {
        console.log(error);
      }
    };

    getTotalFavorites();
  }, [hasToken]);
  useProtectedRoute();

  useScrollRestoration(scrollRef);

  const isFullBleedRoute =
    pathName === "/estatusMP" ||
    pathName === "/estatusPay" ||
    pathName === "/terminos_y_condiciones" ||
    pathName === "/aviso_privacidad";

  const showFab = !isFullBleedRoute;

  return (
    <SessionProvider>
      <ProfilePhotoLoader />
      <div
        {...props}
        ref={scrollRef}
        id="scroll-container"
        style={{
          display: "flex",
          flexDirection: "column",
          height: isFullBleedRoute ? "100dvh" : "100vh",
          overflowY: isFullBleedRoute ? "hidden" : "auto",
        }}
      >
        {!isFullBleedRoute && <NavbarResponsive />}
        <main
          style={{
            marginTop: isFullBleedRoute ? 0 : marginTop,
            ...(isFullBleedRoute
              ? {
                  flex: 1,
                  minHeight: 0,
                  height: "100%",
                  padding: 0,
                  overflow: "hidden",
                }
              : {}),
          }}
          className={!isFullBleedRoute ? "container main-content" : ""}
        >
          {children}

          <ModalComponent
            isOpen={dataModal.isOpen}
            title={dataModal.title}
            message={dataModal.message}
            onConfirm={() => dataModal.onConfirm()}
            onClose={() => dataModal.onClose()}
            type={dataModal.type}
            children={dataModal.children}
            showActions={dataModal.showActions}
            confirmLabel={dataModal.confirmLabel}
            cancelLabel={dataModal.cancelLabel}
            confirmLoading={dataModal.confirmLoading}
            compact={dataModal.compact}
          />

          <Notification dataNotification={dataNotification} />

          {!isFullBleedRoute && <Footer />}

          {!isFullBleedRoute && (
              <>
                <span className="block mx-auto my-2 text-center text-[13px]">
                  © {new Date().getFullYear().toString()} PCinBOX Todos los
                  derechos reservados, México.
                </span>
              </>
            )}
        </main>
        {/* <a
          href="https://wa.me/message/W345O6QEZDJEP1?src=qr"
          target="_blank"
          rel="noopener noreferrer"
          className="fab-whatsapp"
        >
          <span className="wave"></span>
          <span className="wave"></span>
          <span className="wave"></span>
          <span className="wave"></span>

          <FaWhatsapp className="fab-icon" />
        </a> */}
      </div>
      {showFab && <FabDock />}
    </SessionProvider>
  );
}
