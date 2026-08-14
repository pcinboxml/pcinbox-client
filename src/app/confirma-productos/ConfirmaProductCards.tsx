"use client";

import { Dispatch, SetStateAction } from "react";
import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";

type ConfirmaProductCardsProps = {
  rows: any[];
  productsToShow?: any[];
  formatCurrency: (value: number) => string;
  loadingRemoveProduct: boolean;
  handleRemoveProduct: (
    idProduct: string | number,
    storeId?: number | null,
  ) => void;
  setRowsConfirmProducts: Dispatch<SetStateAction<any[]>>;
  isBuyNowFlow: boolean;
  updateBuyNowStore: (storeId: number) => void;
  refreshCartFromServer: () => Promise<unknown>;
  requestPost: (...args: any[]) => Promise<any>;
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

export default function ConfirmaProductCards({
  rows,
  productsToShow,
  formatCurrency,
  loadingRemoveProduct,
  handleRemoveProduct,
  setRowsConfirmProducts,
  isBuyNowFlow,
  updateBuyNowStore,
  refreshCartFromServer,
  requestPost,
}: ConfirmaProductCardsProps) {
  const handleQuantityChange = async (row: any, newQty: number) => {
    try {
      const resp = await requestPost(
        {
          idProduct: row.id,
          quantity: newQty,
          storeId: row.storeId,
        },
        "/cart/changeQuantity",
      );
      if (resp?.status === 200) {
        await refreshCartFromServer();
        setRowsConfirmProducts((prev) =>
          prev.map((r) =>
            r.id === row.id ? { ...r, quantity: newQty } : r,
          ),
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleBranchChange = async (row: any, newStoreId: number) => {
    try {
      const sucursalesValidas = Array.isArray(row.sucursal)
        ? row.sucursal.filter((branch: any) => {
            if (branch?.branches?.providerId === 3) {
              return ["leon2", "santafe"].includes(branch?.branches?.name);
            }
            if (branch?.branches?.providerId === 2) {
              return !isTechSmartBranchDisabled(branch?.branches?.name);
            }
            return true;
          })
        : [];
      const newBranchInfo = sucursalesValidas.find(
        (s: any) => s.branchId === newStoreId,
      );
      const newStockMax = newBranchInfo ? newBranchInfo.stock : 999;

      let finalQuantity = row.quantity;
      let showQuantityAlert = false;

      if (finalQuantity > newStockMax) {
        finalQuantity = newStockMax;
        showQuantityAlert = true;
      }

      if (isBuyNowFlow) {
        updateBuyNowStore(newStoreId);
        setRowsConfirmProducts((prev) =>
          prev.map((r) =>
            r.id === row.id
              ? { ...r, storeId: Number(newStoreId), quantity: finalQuantity }
              : r,
          ),
        );
        if (showQuantityAlert) {
          alert(
            `La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva sucursal.`,
          );
        }
        return;
      }

      const resp = await requestPost(
        { idProduct: row.id, storeId: newStoreId },
        "/cart/changeSucursal",
      );

      if (resp.status === 200) {
        await refreshCartFromServer();
        setRowsConfirmProducts((prev) =>
          prev.map((r) =>
            r.id === row.id
              ? { ...r, storeId: Number(newStoreId), quantity: finalQuantity }
              : r,
          ),
        );
        if (showQuantityAlert) {
          alert(
            `La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva sucursal.`,
          );
        }
      }
    } catch (error) {
      console.error("Error al actualizar sucursal:", error);
    }
  };

  return (
    <CheckoutProductCardsList>
      {rows.map((row) => (
        <CheckoutProductCard
          key={`${row.id}-${row.storeId ?? "na"}`}
          mode="editable"
          formatCurrency={formatCurrency}
          loadingRemove={loadingRemoveProduct}
          item={{
            id: row.id,
            products: row.products,
            quantity: Number(row.quantity),
            sucursal: row.sucursal,
            storeId: row.storeId,
            unitPrice: Number(row.totalConIva),
            lineTotal: Number(row.total),
            stock: row.stock,
            imageUrl: resolveProductImage(productsToShow, row.id),
            isUnavailable: Boolean(row.isUnavailable),
            availabilityMessage: row.availabilityMessage,
          }}
          onQuantityChange={(newQty) => handleQuantityChange(row, newQty)}
          onBranchChange={(newStoreId) => handleBranchChange(row, newStoreId)}
          onRemove={() => handleRemoveProduct(row.id, row.storeId)}
        />
      ))}
    </CheckoutProductCardsList>
  );
}
