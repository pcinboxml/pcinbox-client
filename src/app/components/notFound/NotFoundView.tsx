"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import styles from "./notFound.module.css";

export default function NotFoundView() {
  const router = useRouter();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.dataset.fullBleed404 = "1";

    return () => {
      document.body.style.overflow = previousOverflow;
      delete document.documentElement.dataset.fullBleed404;
    };
  }, []);

  const handleRegresar = () => {
    const sameOriginReferrer =
      typeof document !== "undefined" &&
      Boolean(document.referrer) &&
      document.referrer.startsWith(window.location.origin);

    if (sameOriginReferrer) {
      router.back();
      return;
    }

    router.push("/principal");
  };

  return (
    <section className={styles.root} aria-labelledby="not-found-title">
      <div className={styles.card}>
        <div className={styles.logoWrap}>
          <img
            src="/logo.png"
            alt="PCINBOX"
            className={styles.logo}
            width={200}
            height={56}
          />
        </div>

        <p className={styles.code} aria-hidden="true">
          404
        </p>

        <h1 id="not-found-title" className={styles.title}>
          Página no encontrada
        </h1>

        <p className={styles.description}>
          La ruta a la que intentaste acceder no existe o ya no está disponible.
        </p>

        <div className={styles.actions}>
          <button
            type="button"
            className={`checkout-btn checkout-btn--primary ${styles.regresar}`}
            onClick={handleRegresar}
          >
            Regresar
          </button>
        </div>
      </div>
    </section>
  );
}
