"use client";

import type { CSSProperties, ReactNode } from "react";
import { Heart, Share2 } from "lucide-react";
import styles from "./productActionButtons.module.css";

type Size = "sm" | "md";

type FavoriteActionButtonProps = {
  isFavorite: boolean;
  loading?: boolean;
  onClick: () => void | Promise<void>;
  size?: Size;
  className?: string;
};

type ShareActionButtonProps = {
  onClick: () => void | Promise<void>;
  size?: Size;
  className?: string;
};

function sizeClass(size: Size): string {
  return size === "sm" ? styles.sizeSm : styles.sizeMd;
}

export function FavoriteActionButton({
  isFavorite,
  loading = false,
  onClick,
  size = "md",
  className = "",
}: FavoriteActionButtonProps) {
  const iconSize = size === "sm" ? 17 : 19;

  return (
    <button
      type="button"
      disabled={loading}
      onClick={(e) => {
        e.stopPropagation();
        void onClick();
      }}
      aria-label={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
      title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
      className={[
        styles.actionBtn,
        styles.favorite,
        isFavorite ? styles.favoriteActive : "",
        sizeClass(size),
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Heart
        size={iconSize}
        fill={isFavorite ? "currentColor" : "none"}
        strokeWidth={isFavorite ? 2 : 2.25}
        aria-hidden
        className={isFavorite ? styles.heartFilled : undefined}
      />
    </button>
  );
}

export function ShareActionButton({
  onClick,
  size = "md",
  className = "",
}: ShareActionButtonProps) {
  const iconSize = size === "sm" ? 17 : 19;

  return (
    <button
      type="button"
      title="Compartir"
      onClick={(e) => {
        e.stopPropagation();
        void onClick();
      }}
      aria-label="Compartir"
      className={[styles.actionBtn, styles.share, sizeClass(size), className]
        .filter(Boolean)
        .join(" ")}
    >
      <Share2 size={iconSize} strokeWidth={2.25} aria-hidden />
    </button>
  );
}

export function ProductActionButtonsRow({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={[styles.row, className].filter(Boolean).join(" ")}
      style={style}
    >
      {children}
    </div>
  );
}
