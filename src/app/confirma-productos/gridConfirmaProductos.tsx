"use client";

import { GridColDef } from "@mui/x-data-grid";
import { Dispatch, SetStateAction } from "react";
import { MdAutorenew, MdDelete } from "react-icons/md";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import { checkoutLineUiKey } from "@/app/utils/checkoutStorage";
import type { CartLineRef } from "@/app/utils/cartLineHelpers";
import { resolveProductBranchDisplayStock } from "@/app/utils/cartLineHelpers";
import { CartQtyInput } from "@/app/components/UI/CartQtyInput";
import Link from "next/link";
import { useTheContext } from "@/app/services/globalContext";
import { openActionErrorModal } from "@/app/utils/actionErrorModal";
import type ProductI from "@/app/interfaces/products/product.interface";

const GridConfirmaProductos = ({
  isSmallScreen,
  formatCurrency,
  loadingRemoveProduct,
  removingProductKey,
  handleRemoveProduct,
  rowsConfirmProducts,
  setRowsConfirmProducts,
  isBuyNowFlow,
  updateBuyNowStore,
  changeCartLineQuantity,
  changeCartBranch,
  changingSucursal,
  beginChangingSucursal,
  endChangingSucursal,
}: {
  isSmallScreen: boolean;
  formatCurrency: any;
  loadingRemoveProduct: boolean;
  removingProductKey: string | null;
  handleRemoveProduct: (idProduct: string | number, storeId?: number | null) => void;
  rowsConfirmProducts: any[];
  setRowsConfirmProducts: Dispatch<SetStateAction<any[]>>;
  isBuyNowFlow: boolean;
  updateBuyNowStore: (storeId: number) => void;
  changeCartLineQuantity: (
    product: CartLineRef,
    quantity: number,
  ) => Promise<unknown>;
  changeCartBranch: (
    product: CartLineRef,
    newStoreId: number,
    quantity?: number,
  ) => Promise<unknown>;
  changingSucursal: boolean;
  beginChangingSucursal: () => boolean;
  endChangingSucursal: () => void;
}) => {
  const { setDataModal } = useTheContext();
  const columns: GridColDef[] = [
    {
      field: "products",
      headerName: "Productos",
      flex: 2, // ocupa más espacio
      minWidth: 150, // mínimo en móvil
      renderCell: (params: any) => (
        <div className="flex flex-col justify-center items-center min-h-[100%] p-1 gap-1">
          <Link href={`/detailsProduct/${params.row.idProduct ?? params.row.id}`} passHref>
            <span
              title={params.value}
              className={`text-sm md:text-base text-center break-words hover:underline transition-colors cursor-pointer ${
                params.row.isUnavailable ? "text-[var(--checkout-brand)] line-through opacity-70" : "text-[var(--checkout-brand)]"
              }`}
            >
              {params?.value?.length > 150
                ? `${params.value.slice(0, 150)}...`
                : params.value}
            </span>
          </Link>
          {params.row.availabilityMessage ? (
            <span className="text-xs font-semibold text-[var(--checkout-brand)]">
              {params.row.availabilityMessage}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      field: "quantity",
      headerName: "Cantidad",
      flex: 0.5,
      minWidth: 150,
      renderCell: (params: any) => {
        return (
          <div className="flex justify-center items-center min-h-[100%] p-1">
            <CartQtyInput
              qty={params.value}
              maxStock={resolveProductBranchDisplayStock({
                storeId: params.row.storeId,
                product_stock: params.row.sucursal,
                stock: params.row.stock ?? 0,
                providerId: params.row.providerId,
              } as ProductI)}
              disabled={
                params.row.isUnavailable ||
                changingSucursal ||
                loadingRemoveProduct
              }
              onChange={async (newQty) => {
                if (changingSucursal || loadingRemoveProduct) return;
                try {
                  await changeCartLineQuantity(
                    {
                      idProduct: params.row.idProduct ?? params.row.id,
                      storeId: params.row.storeId,
                    },
                    newQty,
                  );
                } catch (error: unknown) {
                  openActionErrorModal(setDataModal, {
                    title: "No se actualizó la cantidad",
                    message:
                      error instanceof Error
                        ? error.message
                        : "Ocurrió un problema al cambiar la cantidad. Revisa tu conexión e intenta de nuevo.",
                  });
                }
              }}
              style={{
                width: "45px",
                textAlign: "center",
                border: "1px solid #ddd",
                borderRadius: "4px",
                padding: "2px",
                fontSize: "14px",
                fontWeight: "600",
                color: "var(--app-text-muted)",
                MozAppearance: "textfield",
              }}
            />
          </div>
        );
      },
    },
    {
      field: "sucursal",
      headerName: "Bodega",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => {
        const handleChangeSucursal = async (newStoreId: number) => {
          if (Number(newStoreId) === Number(params.row.storeId)) return;

          try {
            const sucursalesValidas = Array.isArray(params.row.sucursal) ? params.row.sucursal : [];
            const newBranchInfo = sucursalesValidas.find((s: any) => s.branchId === newStoreId);
            const newStockMax = newBranchInfo ? newBranchInfo.stock : 999;
            
            let finalQuantity = params.row.quantity;
            let showQuantityAlert = false;
            
            if (finalQuantity > newStockMax) {
              finalQuantity = newStockMax;
              showQuantityAlert = true;
            }

            if (isBuyNowFlow) {
              updateBuyNowStore(newStoreId);
              setRowsConfirmProducts((prevRowsConfirmProducts) =>
                prevRowsConfirmProducts.map((row) => {
                  if (String(row.id) !== String(params.row.id)) return row;
                  const idProduct = row.idProduct ?? row.id;
                  return {
                    ...row,
                    id: `${idProduct}:${newStoreId}`,
                    idProduct,
                    storeId: Number(newStoreId),
                    quantity: finalQuantity,
                  };
                }),
              );
              if (showQuantityAlert) {
                alert(`La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva bodega.`);
              }
              return;
            }

            if (!beginChangingSucursal()) return;

            try {
              await changeCartBranch(
                {
                  idProduct: params.row.idProduct ?? params.row.id,
                  storeId: params.row.storeId,
                },
                Number(newStoreId),
                finalQuantity,
              );
              if (showQuantityAlert) {
                alert(
                  `La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva bodega.`,
                );
              }
            } catch {
              openActionErrorModal(setDataModal, {
                title: "No se cambió la bodega",
                message:
                  "No pudimos actualizar la bodega del producto. Intenta de nuevo.",
              });
            } finally {
              endChangingSucursal();
            }
          } catch (error) {
            openActionErrorModal(setDataModal, {
              title: "No se cambió la bodega",
              message:
                "Ocurrió un problema al cambiar de bodega. Revisa tu conexión e intenta de nuevo.",
            });
          }
        };

        if (
          params.value &&
          Array.isArray(params.value) &&
          params.value.length > 0
        ) {
          return (
            <div className="flex justify-center items-center min-h-[100%]">
              {(() => {
                // 1️⃣ Filtrar sucursales permitidas
                // const sucursalesValidas = Array.isArray(params.value)
                //   ? params.value.filter((sucursal: any) =>
                //       ["leon2", "santafe"].includes(sucursal?.branches?.name),
                //     )
                //   : params.value;

                let sucursalesValidas = [];

                if (Array.isArray(params.value)) {
                  sucursalesValidas = params.value.filter((branch: any) => {
                    if (branch?.branches?.providerId === 3) {
                      return ["leon2", "santafe"].includes(
                        branch?.branches?.name,
                      );
                    } else if (branch?.branches?.providerId === 2) {
                      return !isTechSmartBranchDisabled(branch?.branches?.name);
                    } else {
                      return [];
                    }
                  });
                }

                // 2️⃣ Verificar si el storeId actual existe en las opciones
                const storeIdValido = sucursalesValidas.some(
                  (sucursal: any) => sucursal.branchId === params.row.storeId,
                );

                // 3️⃣ Definir el value seguro del select
                const selectValue = storeIdValido
                  ? params.row.storeId.toString()
                  : sucursalesValidas[0]?.branchId?.toString() || "";

                // 4️⃣ Si no hay sucursales válidas, mostrar fallback
                if (sucursalesValidas.length === 0) {
                  return (
                    <span
                      className="text-[color:var(--app-text-muted)] block text-center"
                      style={{ fontSize: "16px", fontWeight: "600" }}
                    >
                      Sin bodega
                    </span>
                  );
                }

                return (
                  <select
                    className="form-select border-gray-300 dark:border-zinc-600"
                    value={selectValue}
                    disabled={
                      changingSucursal ||
                      loadingRemoveProduct ||
                      Boolean(params.row.isUnavailable)
                    }
                    onChange={(e) =>
                      handleChangeSucursal(Number(e.target.value))
                    }
                  >
                    {sucursalesValidas.map((sucursal: any) => (
                      <option
                        key={sucursal.idProductStock}
                        value={sucursal.branchId}
                        disabled={sucursal.stock === 0}
                      >
                        {(() => {
                          let branchName = "";
                          if (process.env.NEXT_PUBLIC_NODE_ENV === "local") {
                            switch (sucursal.branches.name) {
                              case "gdl":
                                branchName = "PCinBOX-GDL"; break;
                              case "leon2":
                                branchName = "PCinBOX-León"; break;
                              case "dicoags2":
                                branchName = "PCinBOX-AG2D"; break;
                              case "Arboledas":
                                branchName = "PCinBOX-AGD"; break;
                              case "CDMX":
                                branchName = "PCinBOX-CDMX"; break;
                              case "GDL":
                                branchName = "PCinBOX-GDL"; break;
                              default:
                                branchName = sucursal.branches.name; break;
                            }
                          } else {
                            switch (sucursal.branches.name) {
                              case "santafe":
                                branchName = "PCinBOX-SFD"; break;
                              case "leon2":
                                branchName = "PCinBOX-León"; break;
                              case "dicoags2":
                                branchName = "PCinBOX-AG2D"; break;
                              case "Arboledas":
                                branchName = "PCinBOX-AGD"; break;
                              case "CDMX":
                                branchName = "PCinBOX-CDMX"; break;
                              case "GDL":
                                branchName = "PCinBOX-GDL"; break;
                              default:
                                branchName = sucursal.branches.name; break;
                            }
                          }
                          return `${branchName} (${sucursal.stock})`;
                        })()}
                      </option>
                    ))}
                  </select>
                );
              })()}
            </div>
          );
        } else {
          let stockProvider1 = 999;
          if (params.row.stock !== undefined && params.row.stock !== null && !isNaN(params.row.stock)) {
            stockProvider1 = params.row.stock;
          }
          
          return (
            <div className="flex justify-center items-center min-h-[100%]">
              <span
                className="text-[color:var(--app-text-muted)] block text-center"
                style={{ fontSize: "18px", fontWeight: "600" }}
              >
                {stockProvider1 === 999 ? "León" : `León (${stockProvider1})`}
              </span>
            </div>
          );
        }
      },
    },
    {
      field: "totalConIva",
      headerName: "Precio Unitario",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => (
        <div className="flex justify-center items-center min-h-[100%] p-1">
          <span className="text-center text-sm md:text-base font-semibold text-[color:var(--app-text-muted)]">
            {formatCurrency(Number(params.value))}
          </span>
        </div>
      ),
    },
    {
      field: "total",
      headerName: "Precio Total",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => (
        <div className="flex justify-center items-center min-h-[100%] p-1">
          <span className="text-center text-sm md:text-base font-semibold text-[color:var(--app-text-muted)]">
            {formatCurrency(Number(params.value))}
          </span>
        </div>
      ),
    },
    {
      field: "action",
      headerName: "",
      flex: 0.3,
      minWidth: 50,
      renderCell: (params: any) => {
        const rowKey = checkoutLineUiKey(
          params.row?.idProduct ?? params.row?.id,
          params.row?.storeId,
        );
        const isRemovingThis = removingProductKey === rowKey;

        return (
        <div
          className="flex justify-center items-center"
          style={{
            height: "100%",
          }}
        >
          <button
            disabled={loadingRemoveProduct || changingSucursal}
            onClick={() => {
              handleRemoveProduct(
                params.row?.idProduct ?? params.row?.id,
                params.row?.storeId,
              );
            }}
            className="p-1 flex justify-center items-center"
          >
            {isRemovingThis ? (
              <MdAutorenew size={20} className="the-spinner" />
            ) : (
              <MdDelete size={25} color="red" />
            )}
          </button>
        </div>
        );
      },
    },
  ];

  return {
    columns,
  };
};

export default GridConfirmaProductos;
