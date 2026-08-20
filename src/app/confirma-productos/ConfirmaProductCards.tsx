"use client";

import { Dispatch, SetStateAction, useRef, useState } from "react";
import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import { checkoutLineUiKey } from "@/app/utils/checkoutStorage";
import { useTheContext } from "@/app/services/globalContext";
import { openActionErrorModal } from "@/app/utils/actionErrorModal";

type ConfirmaProductCardsProps = {
  rows: any[];
  productsToShow?: any[];
  formatCurrency: (value: number) => string;
  loadingRemoveProduct: boolean;
  removingProductKey: string | null;
  handleRemoveProduct: (
    idProduct: string | number,
    storeId?: number | null,
  ) => void;
  setRowsConfirmProducts: Dispatch<SetStateAction<any[]>>;
  isBuyNowFlow: boolean;
  updateBuyNowStore: (storeId: number) => void;
  refreshCartFromServer: () => Promise<unknown>;
  requestPost: (...args: any[]) => Promise<any>;
  changingSucursal: boolean;
  beginChangingSucursal: () => boolean;
  endChangingSucursal: () => void;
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

function productIdOf(row: { id?: any; idProduct?: any }) {
  return row.idProduct ?? row.id;
}

function lineKey(row: { id?: any; idProduct?: any; storeId?: any }) {
  return checkoutLineUiKey(productIdOf(row), row.storeId);
}

function withStoreId(row: any, storeId: number, quantity: number) {
  const idProduct = productIdOf(row);
  return {
    ...row,
    id: `${idProduct}:${storeId}`,
    idProduct,
    storeId: Number(storeId),
    quantity,
  };
}

export default function ConfirmaProductCards({
  rows,
  productsToShow,
  formatCurrency,
  loadingRemoveProduct,
  removingProductKey,
  handleRemoveProduct,
  setRowsConfirmProducts,
  isBuyNowFlow,
  updateBuyNowStore,
  refreshCartFromServer,
  requestPost,
  changingSucursal,
  beginChangingSucursal,
  endChangingSucursal,
}: ConfirmaProductCardsProps) {
  const { setDataModal } = useTheContext();
  const inFlightRef = useRef<Set<string>>(new Set());
  const [inFlightKeys, setInFlightKeys] = useState<string[]>([]);

  const lockLine = (key: string) => {
    if (inFlightRef.current.has(key)) return false;
    inFlightRef.current.add(key);
    setInFlightKeys(Array.from(inFlightRef.current));
    return true;
  };

  const unlockLine = (key: string) => {
    inFlightRef.current.delete(key);
    setInFlightKeys(Array.from(inFlightRef.current));
  };

  const handleQuantityChange = async (row: any, newQty: number) => {
    if (changingSucursal || loadingRemoveProduct) return;
    const key = lineKey(row);
    if (!lockLine(key)) return;
    try {
      const resp = await requestPost(
        {
          idProduct: productIdOf(row),
          quantity: newQty,
          storeId: row.storeId,
        },
        "/cart/changeQuantity",
      );
      if (resp?.status === 200) {
        await refreshCartFromServer();
        setRowsConfirmProducts((prev) =>
          prev.map((r) =>
            String(r.id) === String(row.id) ? { ...r, quantity: newQty } : r,
          ),
        );
      } else {
        openActionErrorModal(setDataModal, {
          title: "No se actualizó la cantidad",
          message:
            resp?.data?.message ||
            "No pudimos guardar la nueva cantidad. Intenta de nuevo.",
        });
      }
    } catch (err) {
      openActionErrorModal(setDataModal, {
        title: "No se actualizó la cantidad",
        message:
          "Ocurrió un problema al cambiar la cantidad. Revisa tu conexión e intenta de nuevo.",
      });
    } finally {
      unlockLine(key);
    }
  };

  const handleBranchChange = async (row: any, newStoreId: number) => {
    if (Number(newStoreId) === Number(row.storeId)) return;
    if (changingSucursal || loadingRemoveProduct) return;
    const key = lineKey(row);
    if (!lockLine(key)) return;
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
            String(r.id) === String(row.id)
              ? withStoreId(r, newStoreId, finalQuantity)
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

      if (!beginChangingSucursal()) return;

      let didApply = false;
      try {
        const resp = await requestPost(
          { idProduct: productIdOf(row), storeId: newStoreId },
          "/cart/changeSucursal",
        );

        if (resp.status === 200) {
          await refreshCartFromServer();
          setRowsConfirmProducts((prev) =>
            prev.map((r) =>
              String(r.id) === String(row.id)
                ? withStoreId(r, newStoreId, finalQuantity)
                : r,
            ),
          );
          didApply = true;
        }
      } finally {
        endChangingSucursal();
      }

      if (didApply && showQuantityAlert) {
        alert(
          `La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva sucursal.`,
        );
      } else if (!didApply) {
        openActionErrorModal(setDataModal, {
          title: "No se cambió la sucursal",
          message:
            "No pudimos actualizar la sucursal del producto. Intenta de nuevo.",
        });
      }
    } catch (error) {
      openActionErrorModal(setDataModal, {
        title: "No se cambió la sucursal",
        message:
          "Ocurrió un problema al cambiar de sucursal. Revisa tu conexión e intenta de nuevo.",
      });
    } finally {
      unlockLine(key);
    }
  };

  return (
    <CheckoutProductCardsList>
      {rows.map((row) => {
        const key = lineKey(row);
        const lineBusy = inFlightKeys.includes(key);
        const idProduct = productIdOf(row);
        return (
          <CheckoutProductCard
            key={key}
            mode="editable"
            formatCurrency={formatCurrency}
            loadingRemove={removingProductKey === key}
            controlsDisabled={
              changingSucursal || lineBusy || loadingRemoveProduct
            }
            item={{
              id: idProduct,
              products: row.products,
              quantity: Number(row.quantity),
              sucursal: row.sucursal,
              storeId: row.storeId,
              unitPrice: Number(row.totalConIva),
              lineTotal: Number(row.total),
              stock: row.stock,
              imageUrl: resolveProductImage(productsToShow, idProduct),
              isUnavailable: Boolean(row.isUnavailable),
              availabilityMessage: row.availabilityMessage,
            }}
            onQuantityChange={(newQty) => handleQuantityChange(row, newQty)}
            onBranchChange={(newStoreId) => handleBranchChange(row, newStoreId)}
            onRemove={() => handleRemoveProduct(idProduct, row.storeId)}
          />
        );
      })}
    </CheckoutProductCardsList>
  );
}
