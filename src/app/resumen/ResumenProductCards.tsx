"use client";

import { useMemo } from "react";
import { MdStore } from "react-icons/md";
import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";
import { checkoutLineUiKey, normalizeStoreId } from "@/app/utils/checkoutStorage";
import { resolveProductBranchLabel } from "@/app/utils/branchDisplay";
import { deliveryGroupKeyFromProduct } from "@/app/utils/checkoutValidation";
import {
  isDigitalDeliveryGroupKey,
  isDigitalOnlyGroup,
} from "@/app/utils/digitalLicense";
import styles from "./resumen.module.css";

type ResumenProductCardsProps = {
  rows: any[];
  productsToShow?: any[];
  formatCurrency: (value: number) => string;
  changingSucursal: boolean;
  loadingRemoveProduct: boolean;
  removingProductKey: string | null;
  onChangeSucursal: (row: any, newStoreId: number) => void | Promise<void>;
  onRemoveProduct: (idProduct: string | number, storeId?: number | null) => void;
};

type BranchGroup = {
  key: string;
  label: string;
  rows: any[];
};

function resolveProductImage(productsToShow: any[] | undefined, id: any) {
  const product = productsToShow?.find(
    (p) => String(p.idProduct) === String(id),
  );
  const raw =
    product?.imageUrl ?? product?.image_url ?? product?.imageUrls ?? [];
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  if (typeof raw === "string") return raw;
  return null;
}

function findSourceProduct(row: any, productsToShow?: any[]) {
  if (!productsToShow?.length) return null;
  const id = String(row.idProduct ?? row.id);
  const rowStore = normalizeStoreId(row.storeId);

  const exact = productsToShow.find(
    (p) =>
      String(p.idProduct) === id &&
      normalizeStoreId(p.storeId) === rowStore,
  );
  if (exact) return exact;

  return productsToShow.find((p) => String(p.idProduct) === id) ?? null;
}

function groupRowsByBranch(
  rows: any[],
  productsToShow?: any[],
): BranchGroup[] {
  const map = new Map<string, BranchGroup>();

  for (const row of rows) {
    const product = findSourceProduct(row, productsToShow);
    const groupKey = product
      ? deliveryGroupKeyFromProduct(product)
      : `fallback:${normalizeStoreId(row.storeId) ?? "null"}:${row.providerId ?? ""}`;

    const existing = map.get(groupKey);
    if (existing) {
      existing.rows.push(row);
      continue;
    }

    const groupProducts = product ? [product] : [];
    const digitalOnly =
      isDigitalDeliveryGroupKey(groupKey) ||
      isDigitalOnlyGroup(groupProducts);

    const label = digitalOnly
      ? "Licencias de software"
      : resolveProductBranchLabel(
          product
            ? {
                storeId: product.storeId,
                product_stock: product.product_stock,
              }
            : {
                storeId: row.storeId,
                product_stock: row.sucursal,
              },
          product?.storeId ?? row.storeId,
        );

    map.set(groupKey, {
      key: groupKey,
      label: label || "PCinBOX-León",
      rows: [row],
    });
  }

  return Array.from(map.values()).sort((a, b) =>
    a.label.localeCompare(b.label, "es", { sensitivity: "base" }),
  );
}

export default function ResumenProductCards({
  rows,
  productsToShow,
  formatCurrency,
  changingSucursal,
  loadingRemoveProduct,
  removingProductKey,
  onChangeSucursal,
  onRemoveProduct,
}: ResumenProductCardsProps) {
  const groups = useMemo(
    () => groupRowsByBranch(rows, productsToShow),
    [rows, productsToShow],
  );

  return (
    <div className={styles.branchGroups}>
      {groups.map((group) => (
        <section key={group.key} className={styles.panel}>
          <header className={styles.panelHeader}>
            <span className={styles.panelHeaderTitle}>
              <MdStore size={18} aria-hidden />
              {group.label}
            </span>
            <span className={styles.panelHeaderMeta}>
              {group.rows.length}{" "}
              {group.rows.length === 1 ? "producto" : "productos"}
            </span>
          </header>
          <CheckoutProductCardsList className={styles.branchProductList}>
            {group.rows.map((row) => {
              const idProduct = row.idProduct ?? row.id;
              const key = checkoutLineUiKey(idProduct, row.storeId);
              return (
                <CheckoutProductCard
                  key={key}
                  mode="branch"
                  formatCurrency={formatCurrency}
                  controlsDisabled={changingSucursal || loadingRemoveProduct}
                  loadingRemove={removingProductKey === key}
                  onBranchChange={(newStoreId) => {
                    void onChangeSucursal(row, newStoreId);
                  }}
                  onRemove={() => {
                    onRemoveProduct(idProduct, row.storeId);
                  }}
                  item={{
                    id: idProduct,
                    products: row.products,
                    quantity: Number(row.quantity),
                    sucursal: row.sucursal,
                    storeId: row.storeId,
                    unitPrice: Number(row.unitPrice ?? 0),
                    lineTotal: Number(row.price),
                    stock: row.stock,
                    imageUrl: resolveProductImage(productsToShow, idProduct),
                  }}
                />
              );
            })}
          </CheckoutProductCardsList>
        </section>
      ))}
    </div>
  );
}
