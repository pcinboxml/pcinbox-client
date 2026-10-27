"use client";

import { useEffect, useMemo, useState } from "react";
import ProductI from "@/app/interfaces/products/product.interface";
import { CartQtyInput } from "@/app/components/UI/CartQtyInput";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { getBranchDisplayName } from "@/app/utils/branchDisplay";
import { subscribeCatalogLiveSync } from "@/app/utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "@/app/utils/catalogLiveSync.utils";
import {
  filterPurchasableBranchStocks,
  isTechSmartBranchDisabled,
} from "@/app/utils/checkoutProviders";
import { formatProductDisplayName } from "@/app/utils/productDisplayName";
import styles from "./[nivel]/pc-build.module.css";

type StockRow = NonNullable<ProductI["product_stock"]>[number];

type Props = {
  product: ProductI;
  onChoose: (selection: {
    product: ProductI;
    storeId: number;
    quantity: number;
  }) => void;
};

export default function BuilderWarehouseModal({ product, onChoose }: Props) {
  const { formatCurrency } = useService();
  const { dicotechBranches } = useTheContext();
  const [liveProduct, setLiveProduct] = useState(product);
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  useEffect(() => {
    setLiveProduct(product);
  }, [product]);

  useEffect(() => {
    setQuantities((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const row of liveProduct.product_stock ?? []) {
        const stock = Math.max(0, Number(row.stock) || 0);
        const current = next[row.idProductStock];
        if (current != null && stock > 0 && current > stock) {
          next[row.idProductStock] = stock;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [liveProduct]);

  useEffect(() => {
    const id = Number(product.idProduct);
    if (!Number.isFinite(id)) return;
    return subscribeCatalogLiveSync(({ updates }) => {
      const relevant = updates.filter((row) => row.idProduct === id);
      if (!relevant.length) return;
      setLiveProduct((current) => applyCatalogLiveUpdates(current, relevant));
    });
  }, [product.idProduct]);

  const branches = useMemo(() => {
    const allowedNames = new Set(
      dicotechBranches.map((branch) => branch.name).filter(Boolean),
    );
    const rows = filterPurchasableBranchStocks(
      liveProduct.providerId,
      liveProduct.product_stock ?? [],
    ).filter((row) => {
      if (Number(liveProduct.providerId) !== 3) return true;
      return allowedNames.has(row.branches?.name || "");
    });

    if (Number(liveProduct.providerId) === 3) {
      rows.sort((a, b) => {
        const rank = (name: string) => {
          if (name === "leon2") return 1;
          if (name === "santafe") return 2;
          return 3;
        };
        return rank((a.branches?.name || "").toLowerCase()) - rank((b.branches?.name || "").toLowerCase());
      });
    }

    return rows.filter((row) => Number(row.stock) > 0);
  }, [dicotechBranches, liveProduct]);

  const choose = (row: StockRow) => {
    const storeId = Number(row.branches?.idBranche ?? row.branchId);
    const stock = Number(row.stock) || 0;
    const quantity = Math.min(stock, Math.max(1, Number(quantities[row.idProductStock] ?? 1)));
    if (!storeId || stock <= 0 || quantity > stock) return;
    if (isTechSmartBranchDisabled(row.branches?.name)) return;
    onChoose({ product: liveProduct, storeId, quantity });
  };

  return (
    <div className={styles.warehouse}>
      <p>Elige la bodega de esta pieza</p>
      <h2>{formatProductDisplayName(liveProduct.name || liveProduct.description)}</h2>
      {branches.length === 0 ? (
        <span className={styles.warehouseEmpty}>
          No hay bodegas con existencia para esta pieza.
        </span>
      ) : (
        <ul>
          {branches.map((row) => {
            const disabled = isTechSmartBranchDisabled(row.branches?.name);
            const stock = Number(row.stock) || 0;
            const quantity = quantities[row.idProductStock] ?? 1;
            return (
              <li key={row.idProductStock}>
                <div className={styles.warehouseName}>
                  <strong>{getBranchDisplayName(row)}</strong>
                  <small>{stock} en existencia</small>
                </div>
                <b>{formatCurrency(Number(liveProduct.price))}</b>
                <div className={styles.warehouseActions}>
                  <CartQtyInput
                    qty={quantity}
                    maxStock={stock}
                    disabled={disabled}
                    onChange={(next) =>
                      setQuantities((prev) => ({
                        ...prev,
                        [row.idProductStock]: next,
                      }))
                    }
                  />
                  <button type="button" disabled={disabled} onClick={() => choose(row)}>
                    {disabled ? "No disponible" : "Elegir"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
