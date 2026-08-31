"use client";

import { Dispatch, SetStateAction, useMemo, useRef, useState } from "react";
import { MdStore } from "react-icons/md";
import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import { getBranchDisplayName } from "@/app/utils/branchDisplay";
import { checkoutLineUiKey } from "@/app/utils/checkoutStorage";
import { useTheContext } from "@/app/services/globalContext";
import { openActionErrorModal } from "@/app/utils/actionErrorModal";
import styles from "./confirma-productos.module.css";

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

function resolveRowBranchLabel(row: any): string {
  const branches = Array.isArray(row.sucursal) ? row.sucursal : [];
  const found = branches.find(
    (b: any) => Number(b.branchId) === Number(row.storeId),
  );
  if (found) {
    const name = getBranchDisplayName(found);
    if (name) return name;
  }
  if (row.storeId == null || row.storeId === "") {
    return "PCinBOX-León";
  }
  return `Sucursal ${row.storeId}`;
}

function groupRowsByBranch(rows: any[]): BranchGroup[] {
  const map = new Map<string, BranchGroup>();

  for (const row of rows) {
    const key =
      row.storeId == null || row.storeId === ""
        ? "none"
        : String(row.storeId);
    const existing = map.get(key);
    if (existing) {
      existing.rows.push(row);
    } else {
      map.set(key, {
        key,
        label: resolveRowBranchLabel(row),
        rows: [row],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.label.localeCompare(b.label, "es", { sensitivity: "base" }),
  );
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

  const branchGroups = useMemo(() => groupRowsByBranch(rows), [rows]);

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
    } catch {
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
    } catch {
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
    <div className={styles.branchGroups}>
      {branchGroups.map((group) => (
        <section key={group.key} className={styles.branchSection}>
          <header className={styles.branchSectionHeader}>
            <span className={styles.branchSectionTitle}>
              <MdStore size={20} aria-hidden />
              {group.label}
            </span>
            <span className={styles.branchSectionCount}>
              {group.rows.length}{" "}
              {group.rows.length === 1 ? "producto" : "productos"}
            </span>
          </header>

          <CheckoutProductCardsList className={styles.branchSectionList}>
            {group.rows.map((row) => {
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
                  onQuantityChange={(newQty) =>
                    handleQuantityChange(row, newQty)
                  }
                  onBranchChange={(newStoreId) =>
                    handleBranchChange(row, newStoreId)
                  }
                  onRemove={() => handleRemoveProduct(idProduct, row.storeId)}
                />
              );
            })}
          </CheckoutProductCardsList>
        </section>
      ))}
    </div>
  );
}
