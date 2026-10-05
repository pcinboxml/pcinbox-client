"use client";

import { MdDarkMode, MdLightMode } from "react-icons/md";
import { useThemeMode } from "@/app/providers/ThemeProvider";
import styles from "./themeToggle.module.css";

type ThemeToggleProps = {
  /** Barra switch (default), compacta (mobile) o fila con etiqueta (drawer) */
  variant?: "switch" | "compact" | "row";
  className?: string;
};

export default function ThemeToggle({
  variant = "switch",
  className = "",
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useThemeMode();
  const isDark = theme === "dark";
  const label = isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro";

  if (variant === "row") {
    return (
      <button
        type="button"
        className={`${styles.row} ${className}`.trim()}
        onClick={toggleTheme}
        aria-label={label}
        title={label}
        aria-pressed={isDark}
      >
        <span className={styles.rowLabel}>
          {isDark ? "Tema oscuro" : "Tema claro"}
        </span>
        <span
          className={`${styles.track} ${isDark ? styles.trackOn : ""}`}
          aria-hidden
        >
          <span className={styles.thumb}>
            {isDark ? <MdDarkMode size={12} /> : <MdLightMode size={12} />}
          </span>
        </span>
      </button>
    );
  }

  const isCompact = variant === "compact";

  return (
    <button
      type="button"
      className={`${styles.switchBtn} ${isCompact ? styles.switchCompact : ""} ${isDark ? styles.switchOn : ""} ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      role="switch"
      aria-checked={isDark}
    >
      {!isCompact ? (
        <span className={styles.switchIconLeft} aria-hidden>
          <MdLightMode size={14} />
        </span>
      ) : null}
      <span className={styles.track} aria-hidden>
        <span className={styles.thumb}>
          {isDark ? <MdDarkMode size={12} /> : <MdLightMode size={12} />}
        </span>
      </span>
      {!isCompact ? (
        <span className={styles.switchIconRight} aria-hidden>
          <MdDarkMode size={14} />
        </span>
      ) : null}
    </button>
  );
}
