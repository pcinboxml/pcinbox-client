"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FavoritesI } from "../interfaces/favorites/favorites.interface";
import ProductI from "../interfaces/products/product.interface";
import useService from "../services/useService";
import useProveedores from "../services/proveedores/useProveedores";
import { hydrateFavoritesBranchStock } from "../utils/hydrateFavoritesBranchStock";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdate } from "../utils/catalogLiveSync.utils";

export const FAVORITES_PAGE_SIZE = 20;

export type FavoritesSort =
  | "date"
  | "a_z"
  | "z_a"
  | "mayor_precio"
  | "menor_precio";

type UseFavoritesPagedListOptions = {
  enabled?: boolean;
  page: number;
  search: string;
  sort: FavoritesSort | string;
  pageSize?: number;
};

function buildFavoritesQuery(params: {
  page: number;
  limit: number;
  search: string;
  sort: string;
}): string {
  const q = new URLSearchParams();
  q.set("page", String(params.page));
  q.set("limit", String(params.limit));
  const search = params.search.trim();
  if (search) q.set("search", search);
  if (params.sort && params.sort !== "date") {
    q.set("sort", params.sort);
  }
  return `/favorites/getFavoritesUser?${q.toString()}`;
}

export default function useFavoritesPagedList(
  options: UseFavoritesPagedListOptions,
) {
  const {
    enabled = true,
    page,
    search,
    sort,
    pageSize = FAVORITES_PAGE_SIZE,
  } = options;
  const { requestGet } = useService();
  const { requestGetProveedor } = useProveedores();

  const [items, setItems] = useState<FavoritesI[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [listError, setListError] = useState("");

  const requestGetRef = useRef(requestGet);
  requestGetRef.current = requestGet;
  const requestGetProveedorRef = useRef(requestGetProveedor);
  requestGetProveedorRef.current = requestGetProveedor;
  const requestIdRef = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const pageRef = useRef(page);
  pageRef.current = page;
  const searchRef = useRef(search);
  searchRef.current = search;
  const sortRef = useRef(sort);
  sortRef.current = sort;
  const pageSizeRef = useRef(pageSize);
  pageSizeRef.current = pageSize;

  const fetchPage = useCallback(async (opts?: { silent?: boolean }) => {
    if (!enabledRef.current) return;

    const requestId = ++requestIdRef.current;
    if (!opts?.silent) setLoading(true);
    setListError("");

    try {
      const endpoint = buildFavoritesQuery({
        page: pageRef.current,
        limit: pageSizeRef.current,
        search: searchRef.current,
        sort: sortRef.current,
      });
      const resp = await requestGetRef.current(endpoint, false);
      if (requestId !== requestIdRef.current) return;

      if (resp?.status === 200) {
        const payload = resp.data?.data ?? {};
        const list = Array.isArray(payload.data) ? payload.data : [];
        setItems(list);
        setTotalItems(Number(payload.totalItems) || 0);
        setTotalPages(Number(payload.totalPages) || 0);
        setListError("");

        // Tooltip por bodega: hidratar stock de providers 2/3 desde proveedores.
        const enriched = await hydrateFavoritesBranchStock(
          list,
          requestGetProveedorRef.current,
        );
        if (requestId !== requestIdRef.current) return;
        setItems(enriched);
      } else {
        setListError(
          "No pudimos cargar tus favoritos. Intenta de nuevo.",
        );
      }
    } catch {
      if (requestId !== requestIdRef.current) return;
      setListError(
        "No pudimos cargar tus favoritos. Revisa tu conexión e intenta de nuevo.",
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setReady(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setReady(false);
      return;
    }
    void fetchPage();
  }, [enabled, page, search, sort, pageSize, fetchPage]);

  useEffect(() => {
    if (!enabled) return;
    return subscribeCatalogLiveSync(({ updates }) => {
      setItems((prev) =>
        prev.map((item) => {
          const productId = Number(item.productId ?? item.products?.idProduct);
          const update = updates.find((row) => row.idProduct === productId);
          if (!update || !item.products) return item;
          const products = applyCatalogLiveUpdate(
            {
              ...item.products,
              idProduct: String(item.products.idProduct ?? productId),
              quantity: Number(item.products.quantity ?? 1),
            } as ProductI,
            update,
          );
          return {
            ...item,
            products,
            ...(products.active != null ? { active: products.active } : {}),
          };
        }),
      );
    });
  }, [enabled]);

  const refreshPage = useCallback(async () => {
    await fetchPage({ silent: true });
  }, [fetchPage]);

  const removeItemLocally = useCallback((productId: number) => {
    setItems((prev) =>
      prev.filter((item) => Number(item.productId) !== productId),
    );
    setTotalItems((prev) => Math.max(0, prev - 1));
  }, []);

  return {
    items,
    totalPages,
    totalItems,
    loading,
    ready,
    listError,
    refreshPage,
    removeItemLocally,
  };
}
