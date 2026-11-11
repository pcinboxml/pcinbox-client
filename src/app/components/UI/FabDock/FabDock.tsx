"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import BtnAndroide from "../BtnAndroide/BtnAndroide";
import BtnFloat from "../BtnFloat/BtnFloat";
import styles from "./fabDock.module.css";

/** Alto del robot + letrero + WhatsApp, para que el grupo no se salga de la pantalla. */
const FAB_STACK_PX = 170;

function placeAboveCheckoutBars() {
  const root = document.documentElement;
  if (window.innerWidth >= 1200) {
    root.style.removeProperty("--fab-avoid-bottom");
    return;
  }

  const vh = window.innerHeight;
  const vw = window.innerWidth;
  let avoid = 0;

  document.querySelectorAll(".checkout-sticky-actions").forEach((node) => {
    const rect = node.getBoundingClientRect();
    if (rect.height < 8 || rect.width < 40) return;
    const hitsRight = rect.right > vw - 150;
    const hitsBottom = rect.bottom > vh - 28 && rect.top < vh - 8;
    if (!hitsRight || !hitsBottom) return;
    avoid = Math.max(avoid, vh - rect.top + 10);
  });

  if (avoid <= 0) {
    root.style.removeProperty("--fab-avoid-bottom");
    return;
  }

  const cap = Math.max(0, vh - FAB_STACK_PX);
  root.style.setProperty(
    "--fab-avoid-bottom",
    `${Math.ceil(Math.min(avoid, cap))}px`,
  );
}

const FabDock = () => {
  const pathname = usePathname();

  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(placeAboveCheckoutBars);
    };

    schedule();
    const scroller = document.getElementById("scroll-container");
    scroller?.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      scroller?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      document.documentElement.style.removeProperty("--fab-avoid-bottom");
    };
  }, [pathname]);

  return (
    <div className={styles.dock} data-fab-dock aria-label="Acciones rápidas">
      <BtnAndroide />
      <BtnFloat />
    </div>
  );
};

export default FabDock;
