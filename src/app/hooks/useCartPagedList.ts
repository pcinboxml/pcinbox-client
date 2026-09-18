"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import useService from "../services/useService";
import { getCartPageCached } from "../utils/cartFetchCache";
import { subscribeCartMutation } from "../utils/cartSyncBus";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";
import type {
  CartPageSummary,
  CartPagination,
  CartPagePayload,
} from "../utils/cartFetchCache";

import { isListLoadEmpty } from "../utils/listLoadState";

export const CART_PAGE_SIZE = 5;

export type { CartPageSummary, CartPagination, CartPagePayload };

type UseCartPagedListOptions = {
  /** Si false, no carga (p. ej. modal cerrado). Default true. */
  enabled?: boolean;
};

export function buildCartSummary(items: ProductI[]): CartPageSummary {
  return items.reduce(
    (acc, item) => {
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) return acc;
      acc.quantityTotal += qty;
      acc.subtotal += qty * Number(item.price || 0);
      return acc;
    },
    { quantityTotal: 0, subtotal: 0 },
  );
}

export function filterListableCartItems(items: ProductI[]): ProductI[] {
  return items.filter((item) => Number(item.stock) !== 0);
}

/** Paginado local (invitado o fallback si el API no manda pagination). */
export function paginateCartItems(
  allItems: ProductI[],
  nextPage: number,
  pageSize: number = CART_PAGE_SIZE,
): {
  page: number;
  items: ProductI[];
  totalRows: number;
  totalPages: number;
  summary: CartPageSummary;
} {
  const all = filterListableCartItems(allItems);
  const totalRows = all.length;
  const totalPages = totalRows === 0 ? 0 : Math.ceil(totalRows / pageSize);
  const page =
    totalPages === 0 ? 1 : Math.min(Math.max(1, nextPage), totalPages);
  const start = (page - 1) * pageSize;
  return {
    page,
    items: all.slice(start, start + pageSize),
    totalRows,
    totalPages,
    summary: buildCartSummary(all),
  };
}

export default function useCartPagedList(
  options: UseCartPagedListOptions = {},
) {
  const { enabled = true } = options;
  const { dataCart, hasToken } = useTheContext();
  const { requestGet } = useService();

  const [page, setPageState] = useState(1);
  const [items, setItems] = useState<ProductI[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRows, setTotalRows] = useState(0);
  const [summary, setSummary] = useState<CartPageSummary>({
    quantityTotal: 0,
    subtotal: 0,
  });
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [listError, setListError] = useState("");

  const pageRef = useRef(page);
  pageRef.current = page;

  const requestGetRef = useRef(requestGet);
  requestGetRef.current = requestGet;

  const requestIdRef = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const applyLocalPage = useCallback((nextPage: number, source: ProductI[]) => {
    const result = paginateCartItems(source, nextPage, CART_PAGE_SIZE);
    setPageState(result.page);
    setItems(result.items);
    setTotalRows(result.totalRows);
    setTotalPages(result.totalPages);
    setSummary(result.summary);
    setLoading(false);
    setReady(true);
  }, []);

  const fetchServerPage = useCallback(async (nextPage: number, force = false) => {
    if (!enabledRef.current) return;

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setListError("");

    try {
      let targetPage = Math.max(1, nextPage);

      for (let attempt = 0; attempt < 3; attempt++) {
        if (requestId !== requestIdRef.current || !enabledRef.current) {
          return;
        }

        const cachedEntry = await getCartPageCached(
          targetPage,
          CART_PAGE_SIZE,
          async (): Promise<CartPagePayload | null> => {
            const resp = await requestGetRef.current(
              `/cart/getCart?page=${targetPage}&limit=${CART_PAGE_SIZE}`,
              false,
            );

            if (resp?.status !== 200) return null;

            const payload = resp.data;
            const rawData: ProductI[] = Array.isArray(payload?.data)
              ? payload.data
              : [];
            const pagination = payload?.pagination as CartPagination | undefined;
            const remoteSummary = payload?.summary as CartPageSummary | undefined;

            if (!pagination) {
              const local = paginateCartItems(rawData, targetPage, CART_PAGE_SIZE);
              return {
                items: local.items,
                pagination: {
                  page: local.page,
                  limit: CART_PAGE_SIZE,
                  totalRows: local.totalRows,
                  totalPages: local.totalPages,
                },
                summary: local.summary,
              };
            }

            return {
              items: rawData,
              pagination: {
                page: Number(pagination.page) || targetPage,
                limit: Number(pagination.limit) || CART_PAGE_SIZE,
                totalRows: Number(pagination.totalRows) || 0,
                totalPages: Number(pagination.totalPages) || 0,
              },
              summary: {
                quantityTotal: Number(remoteSummary?.quantityTotal) || 0,
                subtotal: Number(remoteSummary?.subtotal) || 0,
              },
            };
          },
          { force },
        );

        if (requestId !== requestIdRef.current || !enabledRef.current) {
          return;
        }

        if (!cachedEntry) {
          setListError(
            "No pudimos cargar tu carrito. Revisa tu conexión e intenta de nuevo.",
          );
          setReady(true);
          return;
        }

        const { items: rawData, pagination, summary: remoteSummary } =
          cachedEntry;
        const resolvedTotalPages = Number(pagination.totalPages) || 0;
        const resolvedTotalRows = Number(pagination.totalRows) || 0;

        if (
          rawData.length === 0 &&
          targetPage > 1 &&
          resolvedTotalRows > 0
        ) {
          const fallback = Math.min(
            targetPage - 1,
            Math.max(1, resolvedTotalPages),
          );
          if (fallback === targetPage) break;
          targetPage = fallback;
          continue;
        }

        setPageState(Number(pagination.page) || targetPage);
        setItems(rawData);
        setTotalRows(resolvedTotalRows);
        setTotalPages(resolvedTotalRows === 0 ? 0 : resolvedTotalPages);
        setSummary({
          quantityTotal: Number(remoteSummary?.quantityTotal) || 0,
          subtotal: Number(remoteSummary?.subtotal) || 0,
        });
        setListError("");
        setReady(true);
        return;
      }
    } catch {
      if (requestId !== requestIdRef.current) return;
      setListError(
        "No pudimos cargar tu carrito. Revisa tu conexión e intenta de nuevo.",
      );
      setReady(true);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const setPage = useCallback(
    (nextPage: number) => {
      if (!hasToken) {
        applyLocalPage(nextPage, dataCart ?? []);
        return;
      }
      void fetchServerPage(nextPage, false);
    },
    [hasToken, dataCart, applyLocalPage, fetchServerPage],
  );

  const refreshPage = useCallback(async () => {
    if (!hasToken) {
      applyLocalPage(pageRef.current, dataCart ?? []);
      return;
    }
    // Tras mutación: forzar red (no usar cache de página)
    await fetchServerPage(pageRef.current, true);
  }, [hasToken, dataCart, applyLocalPage, fetchServerPage]);

  useEffect(() => {
    if (!enabled) {
      requestIdRef.current += 1;
      setLoading(false);
      return;
    }
    if (!hasToken) return;
    void fetchServerPage(1, false);
  }, [enabled, hasToken, fetchServerPage]);

  useEffect(() => {
    if (!hasToken) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    return subscribeCartMutation(() => {
      if (!enabledRef.current) return;

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void fetchServerPage(pageRef.current, true);
      }, 350);
    });
  }, [hasToken, fetchServerPage]);

  useEffect(() => {
    if (!enabled || hasToken) return;
    applyLocalPage(pageRef.current, dataCart ?? []);
  }, [enabled, hasToken, dataCart, applyLocalPage]);

  // Logged-in modal/órdenes: parchear items de la página actual con cron/proveedor.
  useEffect(() => {
    if (!enabled || !hasToken) return;
    return subscribeCatalogLiveSync(({ updates }) => {
      setItems((prev) => {
        if (!prev.length) return prev;
        const next = prev.map((item) =>
          applyCatalogLiveUpdates(item, updates),
        );
        const summaryNext = buildCartSummary(
          filterListableCartItems(next),
        );
        setSummary(summaryNext);
        return next;
      });
    });
  }, [enabled, hasToken]);

  const isEmpty = isListLoadEmpty({
    ready,
    loading,
    listError,
    totalRows,
  });

  return {
    page,
    items,
    totalPages,
    totalRows,
    summary,
    loading,
    ready,
    listError,
    isEmpty,
    setPage,
    refreshPage,
    pageSize: CART_PAGE_SIZE,
  };
}
