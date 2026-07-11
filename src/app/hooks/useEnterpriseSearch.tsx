// hooks/useEnterpriseSearch.ts

"use client";

import { useQuery } from "@tanstack/react-query";

import useDebounced from "./useDebounced";

import { publicEnv } from "@/app/config/env";



import { normalizeSearchTerm } from "@/app/utils/searchNormalization";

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

  return data?.data ?? [];

};



const useEnterpriseSearch = (search: string) => {

  const debouncedSearch = useDebounced(search, 500); // espera 500ms tras la última tecla
  const trimmedSearch = debouncedSearch.trim();

  return useQuery({
    queryKey: ["enterprise-search", trimmedSearch],
    queryFn: () => fetchEnterpriseProducts(trimmedSearch),
    enabled: trimmedSearch.length >= 3, // solo busca a partir de 3 caracteres

    staleTime: 1000 * 60 * 2, // cache 2 minutos

  });

};



export default useEnterpriseSearch;

