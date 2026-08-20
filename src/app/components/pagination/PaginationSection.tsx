"use client";

import React from "react";
import PaginationComponent from "./PaginationComponent";
import styles from "./pagination.module.css";
import { useScrollOnPaginationChange } from "./useScrollOnPaginationChange";
import { LIST_RESULTS_HEADER_ID } from "@/app/utils/scrollUtils";

type PaginationSectionProps = {
  count: number;
  page: number;
  onChange: (event: React.ChangeEvent<unknown>, value: number) => void;
  anchorId: string;
  children: React.ReactNode;
  listClassName?: string;
  /**
   * Ancla de scroll al cambiar page (default: LIST_RESULTS_HEADER_ID).
   * En secciones multi-listado (pc-gamer) pasar el id de la sección.
   */
  scrollAnchorId?: string;
  /** Default true. Desactivar si la page ya hace scroll (evitar doble). */
  scrollOnPageChange?: boolean;
  /** Hydrate/restore: no scrollear. */
  suppressScroll?: boolean;
};

export function PaginationBar({
  count,
  page,
  onChange,
  position = "bottom",
}: {
  count: number;
  page: number;
  onChange: (event: React.ChangeEvent<unknown>, value: number) => void;
  position?: "top" | "bottom";
}) {
  if (count <= 1) return null;

  return (
    <div
      className={`${styles.paginationBar} ${
        position === "top" ? styles.paginationBarTop : styles.paginationBarBottom
      }`}
    >
      <PaginationComponent count={count} page={page} onChange={onChange} />
    </div>
  );
}

export default function PaginationSection({
  count,
  page,
  onChange,
  anchorId,
  children,
  listClassName,
  scrollAnchorId,
  scrollOnPageChange = true,
  suppressScroll = false,
}: PaginationSectionProps) {
  const showPagination = count > 1;

  useScrollOnPaginationChange(page, {
    enabled: scrollOnPageChange && showPagination,
    suppress: suppressScroll,
    anchorId: scrollAnchorId ?? LIST_RESULTS_HEADER_ID,
  });

  return (
    <>
      {showPagination && (
        <PaginationBar
          count={count}
          page={page}
          onChange={onChange}
          position="top"
        />
      )}
      <div id={anchorId} className={listClassName}>
        {children}
      </div>
      {showPagination && (
        <PaginationBar
          count={count}
          page={page}
          onChange={onChange}
          position="bottom"
        />
      )}
    </>
  );
}
