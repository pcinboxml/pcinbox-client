"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./filterSearchClear.module.css";

type FilterSearchFieldProps = {
  value: string;
  onClear: () => void;
  children: ReactNode;
  className?: string;
};

export default function FilterSearchField({
  value,
  onClear,
  children,
  className,
}: FilterSearchFieldProps) {
  const hasText = value.trim().length > 0;

  return (
    <div className={className ? `${styles.field} ${className}` : styles.field}>
      {children}
      {hasText ? (
        <button
          type="button"
          className={styles.button}
          data-search-clear=""
          aria-label="Borrar búsqueda"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClear}
        >
          <X size={16} strokeWidth={2.25} />
        </button>
      ) : null}
    </div>
  );
}
