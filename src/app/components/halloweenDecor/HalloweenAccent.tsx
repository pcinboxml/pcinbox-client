"use client";

import { useThemeMode } from "@/app/providers/ThemeProvider";
import {
  HalloweenSvgByKind,
  pickHalloweenSvgKind,
} from "./halloweenSvgs";
import styles from "./halloweenAccent.module.css";

type HalloweenAccentProps = {
  /** Semilla estable (ej. "add-btn", "nav-laptops") */
  seed: string;
  className?: string;
  /** Tamaño visual */
  size?: "sm" | "md";
};

/** Ícono Halloween SVG estable por seed. Solo tema naranja. */
export default function HalloweenAccent({
  seed,
  className = "",
  size = "sm",
}: HalloweenAccentProps) {
  const { theme } = useThemeMode();
  if (theme !== "orange") return null;

  const kind = pickHalloweenSvgKind(seed);
  const px = size === "md" ? 18 : 14;

  return (
    <span
      className={`${styles.accent} ${size === "md" ? styles.md : styles.sm} ${className}`.trim()}
      aria-hidden
    >
      <HalloweenSvgByKind kind={kind} size={px} />
    </span>
  );
}
