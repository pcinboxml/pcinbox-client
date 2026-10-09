"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import GridBranchSelector from "./gridBranchSelector";
import EmptyState from "@/app/components/emptyState/EmptyState";
import { useEffect, useMemo, useState } from "react";
import useService from "@/app/services/useService";
import { MdShoppingCart } from "react-icons/md";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import useStorage from "@/app/services/useStorage";
import { useTheContext } from "@/app/services/globalContext";
import {
  filterPurchasableBranchStocks,
  isTechSmartBranchDisabled,
} from "@/app/utils/checkoutProviders";
import { CartQtyInput } from "../UI/CartQtyInput";
import { subscribeCatalogLiveSync } from "@/app/utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "@/app/utils/catalogLiveSync.utils";

const BranchSelector = ({
  productSelected,
  comprarAhora,
}: {
  productSelected: ProductI;
  comprarAhora?: boolean;
}) => {
  const { handleWriteStorageProgressPay2 } = useStorage();
  const {
    handleAddProductCart,
    loadingByBranch,
    handleChangeQuantity,
    quantities,
    branchesDico,
    handleBuyNowProduct,
  } = GridBranchSelector();
  const { formatCurrency } = useService();
  const { dicotechBranches } = useTheContext();

  const [liveProduct, setLiveProduct] = useState(productSelected);

  useEffect(() => {
    setLiveProduct(productSelected);
  }, [productSelected]);

  useEffect(() => {
    const id = Number(productSelected?.idProduct);
    if (!Number.isFinite(id)) return;
    return subscribeCatalogLiveSync(({ updates }) => {
      const relevant = updates.filter((row) => row.idProduct === id);
      if (!relevant.length) return;
      setLiveProduct((current) => applyCatalogLiveUpdates(current, relevant));
    });
  }, [productSelected?.idProduct]);

  const branches = useMemo(() => {
    return liveProduct.product_stock
      ?.filter((productStockFilter) => {
        if (
          Number(productStockFilter.branches?.providerId) ==
          Number(liveProduct?.providerId)
        ) {
          return productStockFilter;
        }
      })
      .map((prodStock) => ({
        ...prodStock,
        id: prodStock.idProductStock,
        idBranche: prodStock?.branches?.idBranche ?? prodStock?.branchId,
        name: prodStock.branches?.name,
        price: liveProduct.price,
        stock: prodStock.stock,
        action: 1,
      }));
  }, [liveProduct]);

  const getBranchDisplayName = (sucursal: any) => {
    let name = sucursal?.name ?? "";
    if (sucursal?.branches?.providerId === 3) {
      switch (sucursal?.branches.name) {
        case "santafe": name = "PCinBOX-SFD"; break;
        case "leon2": name = "PCinBOX-León"; break;
        case "dicoags2": name = "PCinBOX-AG2D"; break;
        case "Arboledas": name = "PCinBOX-AGD"; break;
        case "gdl": name = "PCinBOX-GDL"; break;
        default: name = sucursal?.branches.name; break;
      }
    } else if (sucursal?.branches?.providerId === 2) {
      const branchName = sucursal?.branches?.name || sucursal?.name || "";
      if (branchName.toUpperCase() === "GDL") name = "PC-GDL";
      else if (branchName.toUpperCase() === "CDMX") name = "PC-CDMX";
      else name = `PC-${branchName}`;
    }
    return `${name}`;
  };

  const filteredBranches = useMemo(() => {
    const allowedNames = new Set(
      dicotechBranches.map((branch) => branch.name).filter(Boolean),
    );

    const providerBranches = filterPurchasableBranchStocks(
      liveProduct?.providerId,
      branches ?? [],
    );

    const result = providerBranches.filter((branch) => {
      if (Number(liveProduct?.providerId) === 3) {
        return allowedNames.has(branch?.branches?.name || "");
      }
      return true;
    });

    if (Number(liveProduct?.providerId) === 3) {
      result.sort((a, b) => {
        const nameA = (a?.branches?.name || "").toLowerCase();
        const nameB = (b?.branches?.name || "").toLowerCase();

        const rank = (name: string) => {
          if (name === "leon2") return 1;
          if (name === "santafe") return 2;
          return 3;
        };

        return rank(nameA) - rank(nameB);
      });
    }

    return result;
  }, [branches, liveProduct, dicotechBranches]);

  const isBranchPurchaseDisabled = (sucursal: any) => {
    if (Number(sucursal?.branches?.providerId) === 2) {
      return isTechSmartBranchDisabled(sucursal?.branches?.name);
    }
    return false;
  };

  const handleAddToCart = (sucursal: any) => {
    if (isBranchPurchaseDisabled(sucursal)) {
      return;
    }
    if (comprarAhora && comprarAhora === true) {
      handleBuyNowProduct(
        liveProduct,
        Number(quantities[sucursal.id] ?? 1),
        sucursal,
      );
      return;
    }
    const quantity = Number(quantities[sucursal.id] ?? 1);
    const stock = Number(sucursal?.stock ?? 0);
    if (quantity <= 0 || stock <= 0 || quantity > stock) return;

    handleAddProductCart(
      liveProduct,
      quantity,
      liveProduct?.price,
      sucursal,
    );

    handleWriteStorageProgressPay2({
      meta: {
        storeIdDico:
          sucursal?.branches?.providerId === 3
            ? branchesDico?.find(
                (br) => br?.name === sucursal?.branches?.name,
              )?.idStore
            : 0,
      },
    });
  };

  return (
    <div className="app-modal-split branch-selector-root">
      {branches && branches.length > 0 ? (
        <>
          <div className="shrink-0 px-4 pt-3">
            <span className="block text-[var(--app-brand-ink,#fff)] text-base text-center bg-[var(--app-brand)] py-2 px-3 rounded">
              Selecciona la bodega que atenderá tu pedido:
            </span>
            <span className="text-sm text-[var(--app-text-muted)] block text-center mt-2 line-clamp-2">
              {liveProduct.name || liveProduct.description}
            </span>
          </div>

          <div className="app-modal-scroll mt-2 px-3 pb-4">
            {/* ── Desktop / Tablet landscape: tabla normal ── */}
            <table
              className="branch-table w-full max-w-full border-collapse hidden sm:table"
              style={{ tableLayout: "fixed" }}
            >
              <colgroup>
                <col style={{ width: "26%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "38%" }} />
              </colgroup>
              <thead>
                <tr style={{ backgroundColor: "var(--app-surface-muted)" }}>
                  {["Bodega", "Existencia (Stock)", "Precio", ""].map(
                    (h, i) => (
                      <th
                        key={i}
                        style={{
                          padding: "10px 8px",
                          textAlign: i === 3 ? "left" : "center",
                          borderBottom: "2px solid var(--app-border)",
                          color: "var(--app-text)",
                          fontWeight: 600,
                          fontSize: 13,
                        }}
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredBranches.map((sucursal, indexBranches) => {
                  const branchDisabled = isBranchPurchaseDisabled(sucursal);

                  return (
                  <tr
                    key={sucursal.id + indexBranches}
                    style={{
                      borderBottom: "1px solid var(--app-border)",
                      backgroundColor: branchDisabled
                        ? "var(--app-surface-muted)"
                        : "var(--app-surface)",
                    }}
                  >
                    <td
                      style={{
                        padding: "10px 8px",
                        color: branchDisabled
                          ? "var(--app-text-subtle)"
                          : "var(--app-text)",
                        textAlign: "center",
                        wordBreak: "break-word",
                      }}
                    >
                      {getBranchDisplayName(sucursal)}
                      {branchDisabled && (
                        <span
                          style={{
                            display: "block",
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "var(--app-brand)",
                            marginTop: "4px",
                          }}
                        >
                          {`Bodega ${getBranchDisplayName(sucursal)} no disponible`}
                        </span>
                      )}
                    </td>
                    <td
                      style={{
                        padding: "10px 8px",
                        color: branchDisabled
                          ? "var(--app-text-subtle)"
                          : "var(--app-text)",
                        fontWeight: 600,
                        textAlign: "center",
                      }}
                    >
                      {sucursal.stock}
                    </td>
                    <td
                      style={{
                        padding: "10px 8px",
                        color: branchDisabled
                          ? "var(--app-text-subtle)"
                          : "var(--app-text-muted)",
                        fontSize: "15px",
                        textAlign: "center",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatCurrency(Number(sucursal?.price))}
                    </td>
                    <td style={{ padding: "10px 8px", overflow: "visible" }}>
                      <QuantityCartRow
                        sucursal={sucursal}
                        quantities={quantities}
                        loadingByBranch={loadingByBranch}
                        handleChangeQuantity={handleChangeQuantity}
                        onAddToCart={handleAddToCart}
                        branchDisabled={branchDisabled}
                      />
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>

            {/* ── Mobile: tarjetas apiladas ── */}
            <div className="sm:hidden flex flex-col gap-3 mt-2">
              {filteredBranches.map((sucursal, indexBranches) => {
                const branchDisabled = isBranchPurchaseDisabled(sucursal);

                return (
                <div
                  key={sucursal.id + indexBranches}
                  style={{
                    border: "1px solid var(--app-border)",
                    borderRadius: "8px",
                    padding: "14px",
                    backgroundColor: branchDisabled
                      ? "var(--app-surface-muted)"
                      : "var(--app-surface)",
                  }}
                >
                  {/* Nombre de sucursal */}
                  <p
                    style={{
                      fontWeight: 700,
                      fontSize: "15px",
                      color: branchDisabled
                        ? "var(--app-text-subtle)"
                        : "var(--app-text)",
                      marginBottom: "8px",
                    }}
                  >
                    {getBranchDisplayName(sucursal)}
                    {branchDisabled && (
                      <span
                        style={{
                          display: "block",
                          fontSize: "12px",
                          fontWeight: 600,
                          color: "var(--app-brand)",
                          marginTop: "4px",
                        }}
                      >
                        {`Bodega ${getBranchDisplayName(sucursal)} no disponible`}
                      </span>
                    )}
                  </p>

                  {/* Stock y precio en fila */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "12px",
                    }}
                  >
                    <div>
                      <span style={{ color: "var(--app-text-muted)", fontSize: "14px" }}>
                        Stock:
                      </span>
                      <span style={{ fontWeight: "bold", marginLeft: "8px", color: branchDisabled ? "var(--app-text-subtle)" : "var(--app-text)" }}>
                        {sucursal.stock}
                      </span>
                    </div>
                    <div>
                      <span style={{ color: "var(--app-text-muted)", fontSize: "14px" }}>
                        Precio:
                      </span>
                      <span style={{ fontWeight: "bold", marginLeft: "8px", color: branchDisabled ? "var(--app-text-subtle)" : "var(--app-text)" }}>
                        {formatCurrency(Number(sucursal?.price))}
                      </span>
                    </div>
                  </div>

                  {/* Cantidad + botón agregar */}
                  <QuantityCartRow
                    sucursal={sucursal}
                    quantities={quantities}
                    loadingByBranch={loadingByBranch}
                    handleChangeQuantity={handleChangeQuantity}
                    onAddToCart={handleAddToCart}
                    fullWidth
                    branchDisabled={branchDisabled}
                  />
                </div>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          title="No hay contenido disponible"
          description="No hay bodegas con existencia para este producto."
          icon="products"
          compact
          className="m-4"
        />
      )}
    </div>
  );
};

/* ─── Subcomponente reutilizable para input cantidad + botón ─── */
interface QuantityCartRowProps {
  sucursal: any;
  quantities: Record<number, number | "">;
  loadingByBranch: Record<number, boolean>;
  handleChangeQuantity: (id: number, value: string) => void;
  onAddToCart: (sucursal: any) => void;
  fullWidth?: boolean;
  branchDisabled?: boolean;
}

const QuantityCartRow = ({
  sucursal,
  quantities,
  loadingByBranch,
  handleChangeQuantity,
  onAddToCart,
  fullWidth,
  branchDisabled = false,
}: QuantityCartRowProps) => {
  const outOfStock = sucursal.stock === 0;
  const isLoading = loadingByBranch[sucursal.id];
  const isDisabled = outOfStock || branchDisabled || isLoading;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        minWidth: 0,
        flexWrap: "nowrap",
        width: fullWidth ? "100%" : "auto",
      }}
    >
      <CartQtyInput
        qty={Number(quantities[sucursal.id] ?? 1)}
        maxStock={sucursal.stock}
        disabled={outOfStock || branchDisabled}
        onChange={(newQty) => handleChangeQuantity(sucursal.id, newQty.toString())}
        onEnter={() => {
          if (!outOfStock && !branchDisabled && !isLoading) {
            onAddToCart(sucursal);
          }
        }}
        className=""
        style={{
          width: "40px",
          minWidth: "40px",
          textAlign: "center",
          opacity: outOfStock || branchDisabled ? 0.5 : 1,
          flexShrink: 0,
        }}
      />
      <button
        onClick={() => onAddToCart(sucursal)}
        disabled={isDisabled}
        style={{
          backgroundColor:
            outOfStock || branchDisabled ? "#6c757d" : "var(--app-brand)",
          color:
            outOfStock || branchDisabled
              ? "#fff"
              : "var(--app-brand-ink, #fff)",
          border: "none",
          padding: "10px 12px",
          borderRadius: "4px",
          cursor: isDisabled ? "not-allowed" : "pointer",
          fontWeight: 600,
          opacity: isDisabled ? 0.6 : 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "6px",
          flex: fullWidth ? 1 : "0 0 auto",
          flexShrink: 0,
          minHeight: "40px",
        }}
      >
        <LoadingButtonContent loading={isLoading} spinnerSize={20}>
          <span className="inline-flex items-center justify-center gap-1.5">
            <MdShoppingCart size={20} color="currentColor" />
            {fullWidth && (
              <span style={{ fontSize: "14px" }}>
                {branchDisabled
                  ? "No disponible"
                  : outOfStock
                    ? "Sin stock"
                    : "Agregar al carrito"}
              </span>
            )}
          </span>
        </LoadingButtonContent>
      </button>
    </div>
  );
};

export default BranchSelector;
