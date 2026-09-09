"use client";

import { useQuery } from "@tanstack/react-query";
import useDebounced from "./useDebounced";
import { publicEnv } from "@/app/config/env";
import { normalizeSearchTerm } from "@/app/utils/searchNormalization";
import { isActiveCatalogSearchHit } from "@/app/utils/catalogSearchVisibility";

const fetchEnterpriseProducts = async (search: string) => {
  if (!search) return [];

  const normalizedSearch = normalizeSearchTerm(search);

  const res = await fetch(
    `${publicEnv.apiUrlProveedor}/searchProductInput?q=${encodeURIComponent(
      normalizedSearch,
    )}`,
  );

  if (!res.ok) throw new Error("Error al buscar productos");

  const data = await res.json();
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.filter(isActiveCatalogSearchHit);
};

type EnterpriseSearchOptions = {
  /** 0 = sin debounce extra (si el caller ya debouncea). Default 350. */
  debounceMs?: number;
};

const useEnterpriseSearch = (
  search: string,
  options?: EnterpriseSearchOptions,
) => {
  const debounceMs = options?.debounceMs ?? 350;
  const debouncedSearch = useDebounced(search, debounceMs);
  const trimmedSearch = debouncedSearch.trim();

  return useQuery({
    queryKey: ["enterprise-search", trimmedSearch],
    queryFn: () => fetchEnterpriseProducts(trimmedSearch),
    enabled: trimmedSearch.length >= 3,
    // Precios/stock cambian por socket; no conviene cachear minutos.
    staleTime: 15_000,
    gcTime: 60_000,
  });
};

export default useEnterpriseSearch;
