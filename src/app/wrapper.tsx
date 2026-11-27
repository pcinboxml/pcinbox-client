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
import useCartNavigationSync from "./hooks/useCartNavigationSync";
import useCatalogLiveSync from "./hooks/useCatalogLiveSync";
import useCheckoutLiveSync from "./hooks/useCheckoutLiveSync";
import useCheckoutLiveAvailability from "./hooks/useCheckoutLiveAvailability";
import { ProfilePhotoLoader } from "./hooks/useProfilePhotoSync";
import useProtectedRoute from "./middleware/protectedRoute";
import NavbarResponsive from "./components/navbarMobile/NavbarMobile";
import { useScrollRestoration } from "./services/useScrollRestauration";
import FabDock from "./components/UI/FabDock/FabDock";
import GlobalLoader from "./components/UI/GlobalLoader/GlobalLoader";
import useService from "./services/useService";
import { getAuthUserId } from "./utils/authStorage";
import useMissingPhoneReminder from "./hooks/useMissingPhoneReminder";
import EnvTestBanner from "./components/envTestBanner/EnvTestBanner";
import PwaInstall from "./components/pwa/PwaInstall";
import HalloweenDecor from "./components/halloweenDecor/HalloweenDecor";
import SessionIdleGuard from "./components/sessionIdleGuard/SessionIdleGuard";

export default function AppWrapper({
  children,
  ...props
}: {
  children: React.ReactNode;
}) {
  const [marginTop, setMarginTop] = useState("10px");
  const [is404FullBleed, setIs404FullBleed] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const stickyHeaderRef = useRef<HTMLDivElement>(null);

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
    socketServer,
    socketCron,
    setDataCart,
  } = useTheContext();

  const { dataCartStorege } = useStorage();
  const { syncCartOnAuth } = useCartSync();
  const { clearCartAfterPaymentConfirmed } = useCheckoutSession();
  useCheckoutBootstrap();
  useCartNavigationSync();
  useCatalogLiveSync();
  useCheckoutLiveSync();
  useCheckoutLiveAvailability();
  useMissingPhoneReminder();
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

  useEffect(() => {
    const checkoutOpen = [
      "/confirma-productos",
      "/opciones-entrega",
      "/forma-de-pago",
      "/resumen",
    ].some((prefix) => pathName?.startsWith(prefix));

    let timer: ReturnType<typeof setTimeout> | null = null;

    const resumeCatalogSockets = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      const catalog = socketServer.current;
      const cron = socketCron.current;
      if (catalog && !catalog.connected) catalog.connect();
      if (cron && !cron.connected) cron.connect();
    };

    const pauseCatalogSockets = () => {
      if (checkoutOpen || document.visibilityState === "visible") {
        resumeCatalogSockets();
        return;
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.visibilityState !== "hidden" || checkoutOpen) return;
        socketServer.current?.disconnect();
        socketCron.current?.disconnect();
      }, 20_000);
    };

    document.addEventListener("visibilitychange", pauseCatalogSockets);
    pauseCatalogSockets();

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", pauseCatalogSockets);
    };
  }, [pathName, socketServer, socketCron]);

  useProtectedRoute();

  useScrollRestoration(scrollRef);

  /* Altura del header sticky → barras Ordenar/Filtrar se pegan justo debajo */
  useEffect(() => {
    const el = stickyHeaderRef.current;
    if (!el) return;

    const syncHeaderHeight = () => {
      document.documentElement.style.setProperty(
        "--app-header-sticky-height",
        `${Math.ceil(el.getBoundingClientRect().height)}px`,
      );
    };

    syncHeaderHeight();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncHeaderHeight)
        : null;
    ro?.observe(el);
    window.addEventListener("resize", syncHeaderHeight);

    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", syncHeaderHeight);
    };
  }, [pathName, is404FullBleed]);

  useEffect(() => {
    const sync404Flag = () => {
      setIs404FullBleed(
        document.documentElement.dataset.fullBleed404 === "1",
      );
    };

    sync404Flag();
    const observer = new MutationObserver(sync404Flag);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-full-bleed-404"],
    });

    return () => observer.disconnect();
  }, [pathName]);

  const isFullBleedRoute =
    is404FullBleed ||
    pathName === "/estatusMP" ||
    pathName === "/estatusPay" ||
    pathName === "/terminos_y_condiciones" ||
    pathName === "/servicio-tecnico" ||
    pathName === "/aviso_privacidad";

  const isNoScrollRoute =
    is404FullBleed ||
    pathName === "/estatusMP" ||
    pathName === "/estatusPay";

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
          height: "100dvh",
          overflowY: isNoScrollRoute ? "hidden" : "auto",
          overflowX: "hidden",
          background: "var(--app-bg)",
          color: "var(--app-text)",
          paddingLeft: "env(safe-area-inset-left, 0px)",
          paddingRight: "env(safe-area-inset-right, 0px)",
        }}
      >
        {/* Wrapper relativo: Halloween scrollea con el contenido (no fixed) */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            flex: "1 0 auto",
            minHeight: "100%",
            zIndex: 0,
          }}
        >
          <HalloweenDecor />
          {/* Header sticky como unidad: evita hueco bajo el top al scrollear */}
          <div
            ref={stickyHeaderRef}
            style={{
              position: "sticky",
              top: 0,
              zIndex: 9999,
              background: "var(--app-bg)",
              paddingTop: "env(safe-area-inset-top, 0px)",
            }}
          >
            <EnvTestBanner />
            <PwaInstall />
            {!isFullBleedRoute && <NavbarResponsive />}
          </div>
          <main
            style={{
              marginTop: isFullBleedRoute ? 0 : marginTop,
              position: "relative",
              zIndex: 1,
              ...(isFullBleedRoute
                ? {
                  flex: 1,
                  minHeight: 0,
                  height: "100%",
                  padding: 0,
                  overflow: "visible",
                }
                : {}),
            }}
            className={!isFullBleedRoute ? "w-full max-w-7xl mx-auto px-4 md:px-8 xl:px-12 main-content" : ""}
          >
            {children}

            <Notification dataNotification={dataNotification} />

            {!isFullBleedRoute && <Footer />}

            {!isFullBleedRoute && (
              <>
                <span className="block mx-auto my-2 text-center text-[13px] text-[var(--app-text-muted)]">
                  © {new Date().getFullYear().toString()} PCinBOX Todos los
                  derechos reservados, México.
                </span>
              </>
            )}
          </main>
        </div>
        {/* <a
          href="https://wa.me/524775334127"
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

      <ModalComponent
        isOpen={dataModal.isOpen}
        title={dataModal.title}
        message={dataModal.message}
        onConfirm={dataModal.onConfirm}
        onClose={dataModal.onClose}
        type={dataModal.type}
        children={dataModal.children}
        showActions={dataModal.showActions}
        confirmLabel={dataModal.confirmLabel}
        cancelLabel={dataModal.cancelLabel}
        confirmLoading={dataModal.confirmLoading}
        compact={dataModal.compact}
        preventClose={dataModal.preventClose}
        source={dataModal.source}
      />

      {showFab && <FabDock />}
      <SessionIdleGuard />
      <GlobalLoader />
    </SessionProvider>
  );
}
