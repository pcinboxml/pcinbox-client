"use client";

import { Dispatch, SetStateAction, useEffect } from "react";
import ProductI from "../interfaces/products/product.interface";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";

export default function useProductLiveSync(
  idProduct: number | string | null | undefined,
  setProduct: Dispatch<SetStateAction<ProductI | null | undefined>>,
) {
  useEffect(() => {
    if (!idProduct) return;

    return subscribeCatalogLiveSync(({ updates }) => {
      const relevant = updates.filter(
        (row) => Number(row.idProduct) === Number(idProduct),
      );
      if (!relevant.length) return;

      setProduct((current) => {
        if (!current) return current;
        return applyCatalogLiveUpdates(current, relevant);
      });
    });
  }, [idProduct, setProduct]);
}
