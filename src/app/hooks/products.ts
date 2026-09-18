"use client";

import { useEffect, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { publicEnv } from "@/app/config/env";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";
import { isActiveCatalogSearchHit } from "../utils/catalogSearchVisibility";

const useProducts = (options?: { isPc?: boolean }) => {
  const [products, setProducts] = useState<ProductI[]>([]);

  useEffect(() => {
    const getProducts = async () => {
      const params = new URLSearchParams();
      if (options?.isPc) params.set("isPc", "1");
      const query = params.toString();
      const res = await fetch(
        `${publicEnv.apiUrlProveedor}/getAllProduct${query ? `?${query}` : ""}`,
      );
      const data = await res.json();
      setProducts(data?.data ?? []);
    };

    void getProducts();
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
  };
};

export default useProducts;
