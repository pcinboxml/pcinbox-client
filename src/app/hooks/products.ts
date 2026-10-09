"use client";

import { useEffect, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { publicEnv } from "@/app/config/env";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";
import { isActiveCatalogSearchHit } from "../utils/catalogSearchVisibility";

const useProducts = (options?: { isPc?: boolean }) => {
  const [products, setProducts] = useState<ProductI[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const getProducts = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (options?.isPc) params.set("isPc", "1");
        const query = params.toString();
        const res = await fetch(
          `${publicEnv.apiUrlProveedor}/getAllProduct${query ? `?${query}` : ""}`,
        );
        const data = await res.json();
        if (!cancelled) setProducts(data?.data ?? []);
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void getProducts();
    return () => {
      cancelled = true;
    };
  }, [options?.isPc]);

  useEffect(() => {
    return subscribeCatalogLiveSync(({ updates }) => {
      setProducts((prev) =>
        prev
          .map((item) => applyCatalogLiveUpdates(item, updates))
          .filter((item) => isActiveCatalogSearchHit(item)),
      );
    });
  }, []);

  return {
    products,
    loading,
  };
};

export default useProducts;
