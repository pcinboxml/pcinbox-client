"use client";

import styles from "./brandLogo.module.css";

type BrandLogoProps = {
  className?: string;
  alt?: string;
  loading?: "lazy" | "eager";
  size?: "desktop" | "mobile" | "drawer";
  /** En drawer rojo: forzar logo blanco+caja */
  forceLightAssets?: boolean;
};

function DarkLogoPair({
  alt,
  loading,
}: {
  alt: string;
  loading: "lazy" | "eager";
}) {
  return (
    <>
      <img
        src="/logo_blanco_pcinbox.png"
        alt={alt}
        loading={loading}
        className={styles.wordmark}
        draggable={false}
      />
      <img
        src="/caja_blanca_pcinbox.png"
        alt=""
        loading={loading}
        className={styles.box}
        draggable={false}
        aria-hidden={true}
      />
    </>
  );
}

/**
 * Light: logo.png. Dark: wordmark + caja blancos vía CSS `html.dark`.
 * Sin hooks de tema → mismo HTML en SSR y cliente.
 */
export default function BrandLogo({
  className = "",
  alt = "PCINBOX",
  loading = "lazy",
  size = "desktop",
  forceLightAssets = false,
}: BrandLogoProps) {
  const sizeClass =
    size === "mobile"
      ? styles.sizeMobile
      : size === "drawer"
        ? styles.sizeDrawer
        : styles.sizeDesktop;

  if (forceLightAssets) {
    return (
      <span
        className={`${styles.wrap} ${styles.wrapDark} ${sizeClass} ${className}`.trim()}
      >
        <DarkLogoPair alt={alt} loading={loading} />
      </span>
    );
  }

  return (
    <span className={`${styles.wrap} ${sizeClass} ${className}`.trim()}>
      <span className={styles.lightAssets}>
        <img
          src="/logo.png"
          alt={alt}
          loading={loading}
          className={styles.fullLogo}
          draggable={false}
        />
      </span>
      <span className={`${styles.darkAssets} ${styles.wrapDark}`}>
        <DarkLogoPair alt={alt} loading={loading} />
      </span>
    </span>
  );
}
