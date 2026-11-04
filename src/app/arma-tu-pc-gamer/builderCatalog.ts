"use client";

import { useEffect, useRef, useState } from "react";
import ProductI from "@/app/interfaces/products/product.interface";
import { BranchStockFilterId } from "@/app/utils/branchStockFilters";
import {
  subscribeCatalogLiveSync,
  type CatalogLiveUpdate,
} from "@/app/utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "@/app/utils/catalogLiveSync.utils";
import { ProcessorBrand } from "@/app/utils/motherboardFilters";
import { MidSocket } from "./midLevelRules";

const PAGE_SIZE = 12;

type BuilderBrand = { id: number; name: string };

type BuilderPage = {
  products: ProductI[];
  total: number;
  page: number;
  totalPages: number;
  marcas: BuilderBrand[];
  sockets: string[];
  memoryTypes: string[];
  cpuBrands: ProcessorBrand[];
};

const EMPTY_PAGE: BuilderPage = {
  products: [],
  total: 0,
  page: 1,
  totalPages: 1,
  marcas: [],
  sockets: [],
  memoryTypes: [],
  cpuBrands: [],
};

const CLIENT_CACHE_MS = 15_000;
const FETCH_GAP_MS = 100;
const clientCache = new Map<string, { at: number; page: BuilderPage }>();

function rememberClientPage(url: string, page: BuilderPage) {
  clientCache.delete(url);
  clientCache.set(url, { at: Date.now(), page });
  while (clientCache.size > 40) {
    const oldest = clientCache.keys().next().value;
    if (oldest === undefined) break;
    clientCache.delete(oldest);
  }
}

/** Precio y stock nuevos, misma página y los mismos filtros. No se quitan tarjetas. */
function patchBuilderPage(page: BuilderPage, updates: CatalogLiveUpdate[]): BuilderPage {
  if (!updates.length || page.products.length === 0) return page;
  let changed = false;
  const products = page.products.map((product) => {
    const next = applyCatalogLiveUpdates(product, updates);
    if (next !== product) changed = true;
    return next;
  });
  return changed ? { ...page, products } : page;
}

function patchClientCache(updates: CatalogLiveUpdate[]) {
  for (const [url, hit] of clientCache) {
    const page = patchBuilderPage(hit.page, updates);
    if (page === hit.page) continue;
    clientCache.set(url, { ...hit, page });
  }
}

function readClientPage(url: string): BuilderPage | null {
  const hit = clientCache.get(url);
  if (!hit) return null;
  if (Date.now() - hit.at > CLIENT_CACHE_MS) {
    clientCache.delete(url);
    return null;
  }
  clientCache.delete(url);
  clientCache.set(url, hit);
  return hit.page;
}

function pageFromBody(body: BuilderPage): BuilderPage {
  return {
    products: body.products ?? [],
    total: Number(body.total) || 0,
    page: Number(body.page) || 1,
    totalPages: Number(body.totalPages) || 1,
    marcas: body.marcas ?? [],
    sockets: body.sockets ?? [],
    memoryTypes: body.memoryTypes ?? [],
    cpuBrands: body.cpuBrands ?? [],
  };
}

export type BuilderCatalogArgs = {
  stepId: string;
  nivel: string;
  page: number;
  query: string;
  marcaIds: number[];
  sort: "" | "1" | "2";
  branches: BranchStockFilterId[];
  memoryType: string | null;
  cpuBrand: ProcessorBrand | null;
  socket: string | null;
  socketLock: MidSocket | null;
  platformLock: "INTEL" | "AMD" | null;
  memoryLock: "DDR4" | "DDR5" | null;
  radiators: number[];
  gpuLength: number | null;
  gpuClearance: number | null;
  minSupply: number | null;
  maxDraw: number | null;
  excludeId: string | null;
};

function requestUrl(args: BuilderCatalogArgs, page: number): string {
  const params = new URLSearchParams({
    step: args.stepId,
    nivel: args.nivel,
    page: String(page),
    limit: String(PAGE_SIZE),
  });
  if (args.query) params.set("q", args.query);
  if (args.marcaIds.length) {
    params.set("marcas", [...args.marcaIds].sort((a, b) => a - b).join(","));
  }
  if (args.sort) params.set("sort", args.sort);
  if (args.branches.length) params.set("branches", args.branches.join(","));
  if (args.memoryType) params.set("memoryType", args.memoryType);
  if (args.cpuBrand) params.set("cpuBrand", args.cpuBrand);
  if (args.socket) params.set("socket", args.socket);
  if (args.socketLock) params.set("socketLock", args.socketLock);
  if (args.platformLock) params.set("platformLock", args.platformLock);
  if (args.memoryLock) params.set("memoryLock", args.memoryLock);
  if (args.radiators.length) params.set("radiators", args.radiators.join(","));
  if (args.gpuLength) params.set("gpuLength", String(args.gpuLength));
  if (args.gpuClearance) params.set("gpuClearance", String(args.gpuClearance));
  if (args.minSupply) params.set("minSupply", String(args.minSupply));
  if (args.maxDraw) params.set("maxDraw", String(args.maxDraw));
  if (args.excludeId) params.set("excludeId", args.excludeId);
  return `/api/arma-tu-pc-gamer?${params.toString()}`;
}

export function useBuilderStepCatalog(args: BuilderCatalogArgs) {
  const [result, setResult] = useState<BuilderPage>(EMPTY_PAGE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const filterKey = [
    args.stepId,
    args.nivel,
    args.query,
    args.marcaIds.join(","),
    args.sort,
    args.branches.join(","),
    args.memoryType,
    args.cpuBrand,
    args.socket,
    args.socketLock,
    args.platformLock,
    args.memoryLock,
    args.radiators.join(","),
    args.gpuLength,
    args.gpuClearance,
    args.minSupply,
    args.maxDraw,
    args.excludeId,
  ].join("|");
  const argsRef = useRef(args);
  argsRef.current = args;
  const shownKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const url = requestUrl(argsRef.current, args.page);
    const cached = readClientPage(url);
    if (cached) {
      shownKeyRef.current = filterKey;
      setResult(cached);
      setError(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(false);

    const controller = new AbortController();
    const timers = { start: 0, retry: 0 };
    /** Si solo falló otra página de la misma lista, se queda la que ya se veía; de otro paso o filtro, no. */
    const keepCurrentList = () => {
      if (shownKeyRef.current !== filterKey) {
        shownKeyRef.current = null;
        setResult(EMPTY_PAGE);
      }
      setError(true);
      setLoading(false);
    };
    const load = (retry: boolean) => {
      setLoading(true);
      setError(false);
      fetch(url, { signal: controller.signal })
        .then(async (response) => {
          if (response.status === 429) {
            if (!retry) {
              timers.retry = window.setTimeout(() => load(true), 700);
              return null;
            }
            throw new Error("busy");
          }
          if (!response.ok) throw new Error("catalog");
          return response.json() as Promise<BuilderPage>;
        })
        .then((body) => {
          if (!body) return;
          const page = pageFromBody(body);
          rememberClientPage(url, page);
          shownKeyRef.current = filterKey;
          setResult(page);
          setError(false);
          setLoading(false);
        })
        .catch((fetchError: unknown) => {
          if (fetchError instanceof DOMException && fetchError.name === "AbortError") return;
          keepCurrentList();
        });
    };

    timers.start = window.setTimeout(() => load(false), FETCH_GAP_MS);
    return () => {
      window.clearTimeout(timers.start);
      window.clearTimeout(timers.retry);
      controller.abort();
    };
  }, [filterKey, args.page, attempt]);

  useEffect(() => {
    return subscribeCatalogLiveSync(({ updates }) => {
      patchClientCache(updates);
      setResult((prev) => patchBuilderPage(prev, updates));
    });
  }, []);

  return {
    ...result,
    loading,
    error,
    retry: () => setAttempt((value) => value + 1),
  };
}
