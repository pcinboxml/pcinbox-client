"use client";

import styles from "@/app/components/paymentResult/paymentResult.module.css";

const NotFound = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => {
  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.card}>
          <div className={styles.header}>
            <p className={styles.codeBig} aria-hidden>
              404
            </p>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.subtitle}>{description}</p>
          </div>

          <p className={styles.supportLine}>
            ¿Necesitas ayuda?{" "}
            <a href="https://wa.me/524775334127">Contacta a soporte</a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
