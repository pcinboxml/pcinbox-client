"use client";

import { useThemeMode } from "@/app/providers/ThemeProvider";
import { HwBat, HwPumpkin, HwSpider, HwWeb } from "./halloweenSvgs";
import styles from "./halloweenNavTrim.module.css";

type HalloweenNavTrimProps = {
  variant?: "desktop" | "mobile" | "drawer";
  className?: string;
};

/** Telarañas / acentos Halloween en orillas del navbar. Solo tema naranja. */
export default function HalloweenNavTrim({
  variant = "desktop",
  className = "",
}: HalloweenNavTrimProps) {
  const { theme } = useThemeMode();
  if (theme !== "orange") return null;

  return (
    <div
      className={`${styles.trim} ${styles[variant]} ${className}`.trim()}
      aria-hidden
    >
      <span className={`${styles.corner} ${styles.tl}`}>
        <HwWeb className={styles.web} size={72} />
        <span className={styles.bug}>
          <HwSpider size={16} />
        </span>
      </span>
      <span className={`${styles.corner} ${styles.tr}`}>
        <HwWeb className={`${styles.web} ${styles.webFlip}`} size={72} />
        <span className={styles.bug}>
          <HwSpider size={16} />
        </span>
      </span>
      <span className={`${styles.edge} ${styles.leftEdge}`}>
        <HwPumpkin size={20} />
      </span>
      <span className={`${styles.edge} ${styles.rightEdge}`}>
        <HwBat size={22} />
      </span>
    </div>
  );
}
