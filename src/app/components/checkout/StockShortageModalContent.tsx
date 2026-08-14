"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import type { StockShortageRow } from "@/app/utils/stockShortage.utils";
import styles from "./stockShortageModal.module.css";

type StockShortageModalContentProps = {
  rows: StockShortageRow[];
  fallbackMessage?: string;
};

export default function StockShortageModalContent({
  rows,
  fallbackMessage,
}: StockShortageModalContentProps) {
  if (rows.length === 0) {
    return (
      <div className={styles.wrap}>
        <p className={styles.intro}>
          No hay existencia suficiente en el almacén para completar tu compra.
        </p>
        {fallbackMessage ? (
          <p className={styles.fallback}>{fallbackMessage}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.intro}>
        {rows.length === 1
          ? "Este producto no tiene existencia suficiente en el almacén seleccionado:"
          : "Estos productos no tienen existencia suficiente en el almacén seleccionado:"}
      </p>

      <div className={styles.list} role="list">
        {rows.map((row) => (
          <article
            key={`${row.sku}-${row.warehouseId}-${row.requested}`}
            className={styles.row}
            role="listitem"
          >
            <ImgWithFallback
              src={row.imageUrl || "/imagen-no-encontrada.png"}
              alt=""
              className={styles.thumb}
            />
            <div className={styles.body}>
              <h3 className={styles.name}>{row.displayName}</h3>
              <p className={styles.meta}>
                SKU {row.sku} · Almacén {row.warehouseId}
              </p>
              <div className={styles.badges}>
                <span className={`${styles.badge} ${styles.badgeAvailable}`}>
                  Disponible: {row.available}
                </span>
                <span className={`${styles.badge} ${styles.badgeRequested}`}>
                  Pediste: {row.requested}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
