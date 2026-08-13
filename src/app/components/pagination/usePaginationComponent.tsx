"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  buildPathWithSearchParams,
  withPageParam,
} from "@/app/utils/urlQuery";

const ITEMS_PER_PAGE = 4;

const usePaginationComponent = () => {
  const router = useRouter();
  const pathname = usePathname();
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
    // router.replace (no replaceState) para que useSearchParams actualice routeKey.
    const params = withPageParam(window.location.search, page);
    router.replace(buildPathWithSearchParams(pathname, params), {
      scroll: false,
    });
  }, [page, isReady, pathname, router]);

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
