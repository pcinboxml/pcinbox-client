"use client";

import { useEffect, useState } from "react";

const ITEMS_PER_PAGE = 4;

const syncPageToUrl = (targetPage: number) => {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (targetPage > 1) params.set("page", String(targetPage));
  else params.delete("page");
  const qs = params.toString();
  const nextUrl = qs
    ? `${window.location.pathname}?${qs}`
    : window.location.pathname;
  window.history.replaceState(null, "", nextUrl);
};

const usePaginationComponent = () => {
  const [page, setPage] = useState<number>(1);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pageParam = Number(params.get("page"));
    if (Number.isFinite(pageParam) && pageParam > 1) {
      setPage(pageParam);
    }
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady) return;
    // Scroll lo maneja useScrollRestoration (clave incluye `page`).
    syncPageToUrl(page);
  }, [page, isReady]);

  const handleChangePage = (
    _event: React.ChangeEvent<unknown>,
    value: number,
  ) => {
    setPage(value);
  };

  const startIndex = (page - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;

  return {
    page,
    setPage,
    startIndex,
    endIndex,
    handleChangePage,
    itemsPerPage: ITEMS_PER_PAGE,
  };
};

export default usePaginationComponent;
