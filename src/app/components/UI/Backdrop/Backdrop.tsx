"use client";

import { useEffect, useState } from "react";
import "./Backdrop.css";

interface BackdropProps {
  isOpen: boolean;
  onClick?: () => void;
  zIndex?: number;
  /** "blur" usa backdrop-filter, "dark" solo oscurece */
  variant?: "blur" | "dark";
}

/**
 * Backdrop premium con fade-in/out y blur opcional.
 * Se monta/desmonta correctamente para no bloquear el DOM cuando está cerrado.
 */
export default function Backdrop({
  isOpen,
  onClick,
  zIndex = 20,
  variant = "blur",
}: BackdropProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      // Pequeño delay para que el navegador aplique la transición
      const t = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(t);
    } else {
      setVisible(false);
      // Desmontar después del fade-out
      const t = setTimeout(() => setMounted(false), 250);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  if (!mounted) return null;

  return (
    <div
      className={[
        "pcinbox-backdrop",
        `pcinbox-backdrop--${variant}`,
        visible ? "pcinbox-backdrop--visible" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ zIndex }}
      onClick={onClick}
      aria-hidden="true"
    />
  );
}
