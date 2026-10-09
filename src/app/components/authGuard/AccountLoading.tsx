"use client";

import styles from "./accountLoading.module.css";

const AccountLoading = ({ label = "Cargando..." }: { label?: string }) => (
  <div className={styles.wrap}>
    <div className={styles.spinner} role="status" aria-label={label} />
    <span className={styles.label}>{label}</span>
  </div>
);

export default AccountLoading;
