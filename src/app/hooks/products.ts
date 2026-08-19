"use client";

import { useEffect, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { publicEnv } from "@/app/config/env";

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

  return {
    products,
  };
};

export default useProducts;
