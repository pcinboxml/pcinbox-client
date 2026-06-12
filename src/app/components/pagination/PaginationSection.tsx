"use client";

import React from "react";
import PaginationComponent from "./PaginationComponent";
import styles from "./pagination.module.css";

type PaginationSectionProps = {
  count: number;
  page: number;
  onChange: (event: React.ChangeEvent<unknown>, value: number) => void;
  anchorId: string;
  children: React.ReactNode;
  listClassName?: string;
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
}: PaginationSectionProps) {
  const showPagination = count > 1;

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
