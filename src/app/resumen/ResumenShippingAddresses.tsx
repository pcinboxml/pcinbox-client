"use client";

import { useMemo, useState } from "react";
import { MdChevronLeft, MdChevronRight, MdLocationOn, MdStore } from "react-icons/md";
import { formatAddressLine, ResumenDeliveryEntry } from "./resumenAddress.utils";
import styles from "./resumen.module.css";

type Props = {
  entries: ResumenDeliveryEntry[];
};

export default function ResumenShippingAddresses({ entries }: Props) {
  const [page, setPage] = useState(0);
  const total = entries.length;
  const safePage = total > 0 ? Math.min(page, total - 1) : 0;
  const current = total > 0 ? entries[safePage] : null;

  const title = useMemo(() => {
    if (!current) return "Sin destino";
    if (current.kind === "pickup" || current.kind === "digital") {
      return current.methodLabel;
    }
    const address = current.address;
    if (!address) return current.methodLabel;
    const label = [address.street, address.noExt ? `#${address.noExt}` : null]
      .filter(Boolean)
      .join(" ");
    return label || `Dirección ${address.idAddress}`;
  }, [current]);

  if (!total) {
    return (
      <div className={styles.panelBody}>
        <p className={styles.emptyHint}>
          Aún no hay método de entrega configurado para este pedido.
        </p>
      </div>
    );
  }

  const Icon = current?.kind === "home" ? MdLocationOn : MdStore;

  return (
    <div className={styles.addressPanel}>
      <div className={styles.addressScroll} data-cy="resumen-addresses">
        <article className={styles.addressCard} key={current!.key}>
          <div className={styles.addressCardHead}>
            <Icon size={20} aria-hidden />
            <h3 className={styles.addressTitle}>{title}</h3>
          </div>

          {current!.kind === "home" ? (
            <>
              <p className={styles.addressMethod}>{current!.methodLabel}</p>
              {current!.address ? (
                <>
                  <p className={styles.addressLine}>
                    {formatAddressLine(current!.address)}
                  </p>
                  {current!.address.phone1 ? (
                    <p className={styles.addressMeta}>
                      <strong>Tel:</strong> {current!.address.phone1}
                      {current!.address.phone2
                        ? ` / ${current!.address.phone2}`
                        : ""}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className={styles.addressMeta}>
                  No se encontró el domicilio guardado para este envío.
                </p>
              )}
            </>
          ) : current!.kind === "pickup" ? (
            <p className={styles.addressLine}>
              Recogerás tus productos en la sucursal PCinBOX-León.
            </p>
          ) : (
            <p className={styles.addressLine}>
              Licencia o producto digital: sin envío físico.
            </p>
          )}
        </article>
      </div>

      {total > 1 ? (
        <div className={styles.addressPager}>
          <button
            type="button"
            className={styles.addressPagerBtn}
            disabled={safePage <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label="Destino anterior"
          >
            <MdChevronLeft size={20} />
          </button>
          <span className={styles.addressPagerLabel}>
            {safePage + 1} / {total}
          </span>
          <button
            type="button"
            className={styles.addressPagerBtn}
            disabled={safePage >= total - 1}
            onClick={() => setPage((p) => Math.min(total - 1, p + 1))}
            aria-label="Destino siguiente"
          >
            <MdChevronRight size={20} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
